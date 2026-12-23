/*
 * C3 오른쪽 아래. 표지판이 오른쪽 끝, 신호등이 그 위, 회전 안내가 표지판 왼쪽에 놓인다.
 * 세 자리 모두 고정이다. 옆 내용이 길어지거나 사라져도 서로 밀지 않는다.
 */
import { arrivalClock, formatDistance, formatDuration } from '../core/format.js';
import { clamp } from '../core/number.js';
import { speedLimit } from '../core/state.js';
import { measureNumber, measureText, weight } from '../core/text.js';
import { clockText } from './clock-text.js';
import { layoutLaneDock } from './lane-dock.js';

/** ATC 상태 문구. 취소일 때만 주의색 */
export function guideStatus(ui) {
  const t = ui.tokens('turn-guide');
  const type = String(ui.frame.tbt.atcType || '').toLowerCase();
  if (!type || type.startsWith('none')) return { label: 'V-NAVI', color: t.color };
  if (type.includes('cancel')) return { label: 'ATC 취소', color: t.caution };
  return { label: type.includes('prepare') ? 'ATC 준비' : 'ATC 작동', color: t.color };
}

function etaLine(ui, guide, status, maxWidth, t) {
  const { ctx, words } = ui;
  const parts = [formatDuration(guide.nGoPosTime, words), guide.nGoPosDist > 0 ? formatDistance(guide.nGoPosDist) : '', guide.sdiDescr || status.label].filter(Boolean);
  const width = (list, size) => measureText(ctx, list.join('·'), size, weight.text);
  if (parts.length > 1 && guide.nGoPosTime > 0) {
    const arrival = arrivalClock(clockText(ui).time, guide.nGoPosTime);
    const full = [`${parts[0]}(${arrival})`, ...parts.slice(1)];
    if (arrival && width(full, t.etaMin) <= maxWidth) parts[0] = full[0];
  }
  // 자리가 좁으면 먼저 글자를 조금 줄이고, 그래도 넘칠 때만 덜 중요한 것부터 뺀다
  const size = width(parts, t.etaSize) > maxWidth ? t.etaMin : t.etaSize;
  while (parts.length > 1 && width(parts, size) > maxWidth + 2) parts.splice(parts.length > 2 ? 1 : 0, 1);
  const text = parts.join('·');
  return { text, size, w: text ? Math.min(width(parts, size), maxWidth) : 0 };
}

/** 화살표 자리. 거리가 줄며 자릿수가 바뀌어도 화살표가 따라 움직이지 않게 세 자리 폭을 비워 둔다 */
const distanceSlot = (ctx, distance, size) => (distance ? Math.max(...['000m', distance].map((text) => measureNumber(ctx, text, size, weight.value))) : 0);

/** 표지판과 신호등이 서는 기둥. 내용과 상관없이 늘 같은 자리 */
export function guideColumn(ui) {
  const { screen } = ui;
  const sign = ui.tokens('speed-limit');
  const baseY = screen.height - screen.bottom;
  const x = screen.width - screen.padX - sign.radius;
  return { x, baseY, signY: baseY - sign.lift, lightY: baseY - ui.tokens('traffic-light').lift, turnRight: x - sign.radius - ui.tokens('turn-guide').gap };
}

export function layoutGuideBlock(ui) {
  const { ctx, frame, screen } = ui;
  const dock = layoutLaneDock(ui);
  const center = screen.width / 2;
  const centerRight = dock.count ? center + dock.width / 2 + 28 : center + 170;
  const column = guideColumn(ui);
  const { baseY, turnRight: right } = column;

  let turn = null;
  if (frame.tbt) {
    const t = ui.tokens('turn-guide');
    const guide = frame.tbt;
    const status = guideStatus(ui);
    const maxWidth = dock.count ? clamp(right - centerRight, 320, 480) : t.maxWidth;
    const distance = guide.xDistToTurn > 0 ? formatDistance(guide.xDistToTurn) : '';
    const distanceW = distanceSlot(ctx, distance, t.distanceSize);
    const road = guide.mainText || guide.roadName || '';
    const eta = etaLine(ui, guide, status, maxWidth, t);
    turn = { right, maxWidth, distance, distanceW, road, eta, status, code: guide.xTurnInfo > 0 ? guide.xTurnInfo : 0 };
  }

  const limit = speedLimit(frame);
  const sign = limit.value > 0 ? { ...limit, x: column.x, y: column.signY } : null;
  return { turn, sign, light: { x: column.x, y: column.lightY }, baseY };
}
