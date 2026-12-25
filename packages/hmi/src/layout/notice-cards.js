/*
 * 알림 카드가 놓이는 자리와 움직임. 경고와 자동 방향지시등 안내가 같은 카드를 쓴다.
 *   큰 자리   맨 위 가운데. 떠 있는 동안 상태 줄이 비킨다
 *   작은 자리 상태 줄 아래(C3 는 신호등과 같은 높이). 접힌 안내와 방향지시등 안내가 쓴다
 * 카드는 한 번만 내려온다. 떠 있는 동안 내용이 바뀌면 판은 제자리에서 커지거나 줄고 글자는 앞의 것이 옅어진 뒤 새것이 또렷해진다.
 * 접힐 때도 옮겨 가지 않는다. 큰 카드가 옅어지고 작은 자리에서 한 줄이 또렷해진다.
 */
import { motion } from '@carrot-hmi/tokens';
import { easeIn, easeOut, phase, presence } from '../core/motion.js';
import { clamp, mix } from '../core/number.js';
import { fitLines, measureSteady, weight } from '../core/text.js';

const OUT = 0.35; // 바뀌는 시간에서 앞의 글자가 옅어지는 몫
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
  for (const row of rows) row.wide = measureSteady(ctx, row.text, row.size, row.weight);
  const wide = Math.max(...rows.map((row) => row.wide));
  const tall = rows.reduce((sum, row) => sum + row.size * t.line, 0);
  const w = wide + side + size * t.padX * 2;
  return { rows, tall, picture, side, icon, iconRight, wide: wide + side, w, h: Math.max(tall, picture) + size * t.padY * 2 };
}

const smooth = (u) => u * u * (3 - 2 * u);
const later = (time, since) => time - since < -0.02 || time - since > motion.gap / 1000;

/** 바뀌는 동안의 모습. 한 번에 한 장만 그린다 */
function turning(m, time, t) {
  const { card, was } = m;
  const whole = { ...card, alpha: 1, ink: 1, fresh: 1, wasDanger: card.danger };
  // 바뀐 첫 화면부터 움직인다
  const u = was ? clamp(((time - m.turned) * 1000 + motion.step) / t.turn, 0, 1) : 1;
  if (u >= 1) return whole;
  const leaving = u < OUT;
  const seen = leaving ? 1 - u / OUT : mix(motion.floor, 1, (u - OUT) / (1 - OUT));
  // 위험은 첫 화면부터 다 커져 있고 글자도 또렷하다. 바탕만 물든다
  if (card.danger) return { ...whole, fresh: Math.max(motion.floor, easeOut(u)), wasDanger: was.danger };
  if (was.folded !== card.folded) return leaving ? { ...was, alpha: was.alpha * seen } : { ...whole, alpha: seen };
  const fresh = easeOut(u);
  // 커질 때는 판이 먼저 커지고, 줄 때는 글자가 옅어진 뒤에 준다
  const go = (from, to) => mix(from, to, to >= from ? fresh : smooth(u));
  const w = go(was.w, card.w);
  const box = { x: mix(was.x + was.w / 2, card.x + card.w / 2, fresh) - w / 2, y: mix(was.y, card.y, fresh), w, h: go(was.h, card.h), fresh, wasDanger: was.danger };
  if (was.shape === card.shape) return { ...whole, ...box };
  // 같은 자리에서는 다 꺼지기 전에 갈아 끼운다. 판이 비면 깜박인 것처럼 보인다
  return leaving ? { ...was, ...box, danger: card.danger, ink: was.ink * mix(motion.floor, 1, seen) } : { ...whole, ...box, ink: seen };
}

/** 나타남, 사라짐, 바뀜. 돌려주는 slide 는 0 이면 화면 위 바깥, 1 이면 제자리. waits 면 잠깐 끊긴 것은 그대로 둔다 */
function follow(ui, key, want, t, waits) {
  const { memory, time } = ui;
  const id = `card:${key}`;
  let m = memory[id];
  if (!m || later(time, m.time)) m = memory[id] = { card: null, on: !!want, seen: -99, at: -99, from: want ? 1 : 0, k: want ? 1 : 0, was: null, turned: -99, pose: null };
  if (want) {
    const old = m.card;
    const same = old && want.shape === old.shape;
    if (m.pose && !(same && want.y === old.y)) Object.assign(m, { was: m.pose, turned: time });
    if (!m.on) Object.assign(m, { on: true, at: time, from: m.k });
    // 숫자만 바뀌면 판은 넓어지기만 한다
    const spare = same ? Math.max(0, old.w - want.w) : 0;
    Object.assign(m, { card: { ...want, x: want.x - spare / 2, w: want.w + spare }, seen: time });
  } else if (m.on && !(waits && (time - m.seen) * 1000 < t.hold)) {
    Object.assign(m, { on: false, at: time, from: m.k });
  }
  m.time = time;
  const { card } = m;
  // 내려오라는 첫 화면부터 움직인다. 위험은 두 배 빠르게 내려온다
  const age = (length) => clamp(((time - m.at) * 1000 + motion.step) / length, 0, 1);
  if (m.on) m.k = mix(m.from, 1, easeOut(age(card.danger ? t.show / 2 : t.show)));
  else m.k = m.from * (1 - easeIn(age(t.hide)));
  m.pose = card && (m.on || m.k >= 0.01) ? { ...turning(m, time, t), slide: m.k } : null;
  return m.pose;
}

/** 경고가 잠깐 끊긴 동안에는 앞의 것을 그대로 쓴다 */
function held(ui, alert, t) {
  const { memory, time } = ui;
  if (alert) memory.heldAlert = { alert, time };
  const m = memory.heldAlert;
  return m && time >= m.time && (time - m.time) * 1000 < t.hold ? m.alert : null;
}

/** 오래 가는 안내인지. 주의와 위험은 접지 않는다 */
function isFolded(ui, alert, t) {
  const { memory, time } = ui;
  if (!alert || alert.status !== PLAIN || alert.system) return false;
  const words = lasting(alert.text1);
  const m = memory.cardFold;
  const known = m && m.words === words && time >= m.time - 0.02 && (time - m.time) * 1000 < t.remember;
  memory.cardFold = { words, since: known ? m.since : time, time };
  return (time - memory.cardFold.since) * 1000 > t.fold;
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
  return { ...inside, x: (folded ? t.slotX : t.centerX) - inside.w / 2, y, danger, color: danger || alert.status === PLAIN ? a.info : a.caution, subColor: a.sub, folded, shape: `${words}|${alert.size}|${alert.status}|${folded}` };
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
  return { ...inside, x: t.slotX - inside.w / 2, y, danger: false, color: status === 'confirmed' ? a.confirmed : status === 'ended' ? a.ended : a.color, subColor: a.color, folded: true, shape: `${lasting(text1)}|${lasting(text2)}` };
}

const laidOut = new WeakMap();

/** 한 프레임에 한 번만 정한다. above = 큰 자리를 쓰는 정도(0~1), full = 전체 화면 경고인 정도, deep = C4 에서 현재속도까지 내려온 정도 */
export function layoutNoticeCards(ui) {
  if (laidOut.has(ui)) return laidOut.get(ui);
  const t = ui.tokens('notice-card');
  const { alert, indicator } = ui.frame;
  const spoken = held(ui, alert?.text1 || alert?.text2 ? alert : null, t);
  const signal = indicator?.text1 || indicator?.text2 ? indicator : null;
  const folded = isFolded(ui, spoken, t);
  const above = !!spoken && !folded;
  // C4 는 좁아서 작은 자리에 하나만 둔다. 큰 카드가 먼저고, 접힌 안내는 방향지시등 안내에 자리를 내준다
  const first = spoken && (ui.big || above || !signal) ? alertCard(ui, spoken, folded, t) : null;
  const second = signal && (ui.big || !above) ? signalCard(ui, signal, first ? first.y + first.h + t.gap : t.slot, t) : null;
  const isFull = above && spoken.size === FULL;
  const whole = phase(ui, 'cards:full', isFull);
  if (isFull) ui.memory.fullAlert = spoken;
  const deep = !!t.deep && above && first.y + first.h > t.deep;
  const small = [folded ? first : null, second].filter(Boolean);
  const cards = {
    alert: follow(ui, 'alert', first, t, false),
    signal: follow(ui, 'signal', second, t, !first),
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
