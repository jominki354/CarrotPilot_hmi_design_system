/*
 * 알림 카드가 놓이는 자리와 움직임. 경고와 자동 방향지시등 안내가 같은 카드를 쓴다.
 *   큰 자리   맨 위 가운데. 떠 있는 동안 상태 줄이 비킨다
 *   작은 자리 상태 줄 아래(C3 는 신호등과 같은 높이). 접힌 안내와 방향지시등 안내가 쓴다
 * 카드는 위에서 내려와 위로 나간다. 떠 있는 동안 내용이 바뀌면 다시 내려오지 않고 제자리에서 커지거나 줄어든다.
 */
import { motion } from '@carrot-hmi/tokens';
import { easeOut, phase, presence } from '../core/motion.js';
import { clamp, mix } from '../core/number.js';
import { fitLines, measureNumber, weight } from '../core/text.js';

const GROW_FROM = 0.7; // 커질 때는 첫 화면부터 거의 다 커져 있다. 글자가 판 밖으로 나가지 않는다
const FULL = 3;
const PLAIN = 0;
const DANGER = 2;
const STATUS_ROWS_END = 214; // 상태 줄이 끝나는 높이. 신호등이 작은 자리와 같은 높이에 온다
const LOWEST = 580;

const lasting = (text) => String(text || '').replace(/[0-9]+/g, '0');

/** 카드 한 장의 크기와 안에 놓이는 것. 여백과 그림은 모두 첫 줄 글자 크기를 따른다 */
function measure(ui, t, { title, sub, size, subSize, icon, iconRight, width }) {
  const { ctx } = ui;
  const picture = icon ? size * (sub ? t.iconTall : t.icon) : 0;
  const side = picture ? picture + size * t.iconGap : 0;
  const room = width - size * t.padX * 2 - side;
  const rows = [[title, size, weight.value, size * t.shrink], [sub, subSize, weight.text, Math.min(subSize, t.minSubSize)]].filter(([text]) => text)
    .flatMap(([text, own, fontWeight, least]) => {
      const fit = fitLines(ctx, text, room, own, least, fontWeight);
      return fit.lines.map((line) => ({ text: line, size: fit.size, weight: fontWeight, first: text === title }));
    });
  const wide = Math.max(...rows.map((row) => measureNumber(ctx, row.text, row.size, row.weight)));
  const tall = rows.reduce((sum, row) => sum + row.size * t.line, 0);
  const w = wide + side + size * t.padX * 2;
  return { rows, tall, picture, side, icon, iconRight, pad: size * t.padX, w, w0: w, h: Math.max(tall, picture) + size * t.padY * 2 };
}

/** 나타남, 사라짐, 크기 바뀜. 돌려주는 slide 는 0 이면 화면 위 바깥, 1 이면 제자리 */
function follow(ui, key, want, t) {
  const { memory, time } = ui;
  const id = `card:${key}`;
  let m = memory[id];
  if (!m || time < m.time - 0.02 || time - m.time > motion.gap / 1000) m = memory[id] = { card: want, on: !!want, at: -99, from: want ? 1 : 0, k: want ? 1 : 0, turned: -99, was: null };
  const age = (since, length) => clamp(((time - since) * 1000) / length, 0, 1);
  const grows = () => !m.was || m.card.w * m.card.h >= m.was.w * m.was.h;
  const turn = () => (m.was ? Math.max(grows() ? GROW_FROM : motion.floor, easeOut(age(m.turned, motion.roll))) : 1);
  const box = () => Object.fromEntries(['x', 'y', 'w', 'h'].map((name) => [name, m.was ? mix(m.was[name], m.card[name], turn()) : m.card[name]]));
  if (want) {
    if (!m.on) {
      const again = m.card?.words === want.words && (time - m.at) * 1000 < t.again;
      Object.assign(m, { on: true, at: time, from: again ? 1 : m.k, was: null });
    } else if (want.shape !== m.card.shape) {
      Object.assign(m, { was: { ...box(), danger: m.card.danger }, turned: time });
    }
    m.card = want;
  } else if (m.on) {
    Object.assign(m, { on: false, at: time, from: m.k });
  }
  m.time = time;
  const { card } = m;
  if (!card) return null;
  // 위험은 두 배 빠르게 내려온다
  m.k = m.on ? mix(m.from, 1, easeOut(age(m.at, card.danger ? motion.show / 2 : motion.show))) : m.from * (1 - age(m.at, motion.hide));
  if (!m.on && m.k < 0.01) return null;
  return { ...card, ...box(), on: m.on, slide: m.on ? Math.max(motion.floor, m.k) : m.k, fresh: turn(), ink: grows() ? 1 : turn(), wasDanger: m.was ? m.was.danger : card.danger };
}

/** 오래 가는 안내인지. 주의와 위험은 접지 않는다 */
function isFolded(ui, alert, t) {
  const { memory, time } = ui;
  const words = alert && alert.status === PLAIN && !alert.system ? lasting(alert.text1) : null;
  const m = memory.cardFold;
  if (!m || m.words !== words || time < m.time - 0.02 || time - m.time > motion.gap / 1000) memory.cardFold = { words, since: time };
  memory.cardFold.time = time;
  return words !== null && (time - memory.cardFold.since) * 1000 > t.fold;
}

/** 말이 달라도 뜻을 알 수 있게 붙이는 그림. 경고 이름은 `이벤트/종류` 다 */
function alertIcon({ type, status, visual }) {
  const [name, kind] = String(type || '').split('/');
  if (/^driverDistracted/.test(name)) return 'eye';
  if (/Left$/.test(name)) return 'left';
  if (/Right$/.test(name)) return 'right';
  if (kind === 'noEntry') return 'no';
  if (/^(soft|immediate)Disable$/.test(kind) || /steer|unresponsive/i.test(name) || visual === 1) return 'wheel';
  return status === PLAIN ? 'info' : 'warn';
}

function alertCard(ui, alert, folded, t) {
  const a = ui.tokens('alert');
  const full = alert.size === FULL;
  const title = alert.text1 || alert.text2;
  const sub = folded || !alert.text1 ? '' : alert.text2;
  const size = folded ? a.foldedSize : full ? a.fullSize : alert.size === 2 ? a.midSize : a.smallSize;
  const icon = alertIcon(alert);
  const inside = measure(ui, t, { title, sub, size, subSize: full ? a.fullSubSize : a.subSize, icon, iconRight: icon === 'right', width: folded ? t.slotWidth : full ? t.fullWidth : t.width });
  const danger = alert.status === DANGER;
  const words = `${lasting(title)}|${lasting(sub)}`;
  const y = folded ? t.slot : full ? t.fullTop : t.top;
  return { ...inside, x: (folded ? t.slotX : t.centerX) - inside.w / 2, y, danger, color: danger || alert.status === PLAIN ? a.info : a.caution, subColor: a.sub, words, shape: `${words}|${alert.size}|${alert.status}|${folded}` };
}

/** 방향이 문구에만 있으면 놓치기 쉬워 가려는 쪽에 꺾쇠를 붙인다 */
function side(text) {
  const prefixed = /^[좌우] ·/.test(text);
  if ((prefixed ? /^좌/ : /좌|left|左/i).test(text)) return 'left';
  return (prefixed ? /^우/ : /우|right|右/i).test(text) ? 'right' : null;
}

function signalCard(ui, { text1, text2, status }, y, t) {
  const a = ui.tokens('auto-signal');
  const icon = side(text1 || '');
  const inside = measure(ui, t, { title: text1 || text2, sub: text1 ? text2 : '', size: a.size, subSize: a.subSize, icon, iconRight: icon === 'right', width: t.slotWidth });
  return { ...inside, x: t.slotX - inside.w / 2, y, danger: false, color: status === 'confirmed' ? a.confirmed : status === 'ended' ? a.ended : a.color, subColor: a.color, words: lasting(text1), shape: `${lasting(text1)}|${lasting(text2)}|${y}` };
}

const laidOut = new WeakMap();

/** 한 프레임에 한 번만 정한다. above = 큰 자리를 쓰는 정도(0~1), full = 전체 화면 경고인 정도, deep = C4 에서 현재속도까지 내려온 정도 */
export function layoutNoticeCards(ui) {
  if (laidOut.has(ui)) return laidOut.get(ui);
  const t = ui.tokens('notice-card');
  const { alert, indicator } = ui.frame;
  const spoken = alert?.text1 || alert?.text2 ? alert : null;
  const signal = indicator?.text1 || indicator?.text2 ? indicator : null;
  const folded = isFolded(ui, spoken, t);
  const above = !!spoken && !folded;
  // C4 는 좁아서 작은 자리에 하나만 둔다. 큰 카드가 먼저고, 접힌 안내는 방향지시등 안내에 자리를 내준다
  const first = spoken && (ui.big || above || !signal) ? alertCard(ui, spoken, folded, t) : null;
  const second = signal && (ui.big || !above) ? signalCard(ui, signal, first ? first.y + first.h + t.gap : t.slot, t) : null;
  const whole = phase(ui, 'cards:full', above && spoken.size === FULL);
  const deep = !!t.deep && above && first.y + first.h > t.deep;
  const small = [folded ? first : null, second].filter(Boolean);
  const cards = {
    alert: follow(ui, 'alert', first, t),
    signal: follow(ui, 'signal', second, t),
    above: phase(ui, 'cards:above', above).k,
    full: whole.k,
    frame: presence(whole),
    deep: phase(ui, 'cards:deep', deep).k,
    isAbove: above,
    small: small.length > 0,
    smallHalf: Math.max(0, ...small.map((card) => card.w / 2)),
    rects: [first, second].filter(Boolean),
    end: Math.min(LOWEST, Math.max(STATUS_ROWS_END, ...[first, second].filter(Boolean).map((card) => card.y + card.h))),
  };
  laidOut.set(ui, cards);
  return cards;
}
