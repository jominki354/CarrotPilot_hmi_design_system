/*
 * C3 오른쪽 아래. 회전 안내 → 제한속도 → 신호등 순서로 오른쪽에서 왼쪽으로 놓는다.
 * 차로 안내와 부딪히면 신호등을 표지판 위로 올린다.
 */
import { arrivalClock, formatDistance, formatDuration } from '../core/format.js';
import { clamp } from '../core/number.js';
import { speedLimit } from '../core/state.js';
import { measureText, weight } from '../core/text.js';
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

export function layoutGuideBlock(ui) {
  const { ctx, frame, screen } = ui;
  const dock = layoutLaneDock(ui);
  const center = screen.width / 2;
  const centerRight = dock.count ? center + dock.width / 2 + 28 : center + 170;
  const baseY = screen.height - screen.bottom;
  let right = screen.width - screen.padX;

  let turn = null;
  if (frame.tbt) {
    const t = ui.tokens('turn-guide');
    const guide = frame.tbt;
    const status = guideStatus(ui);
    const maxWidth = dock.count ? clamp(right - centerRight - 220, 320, 480) : t.maxWidth;
    const distance = guide.xDistToTurn > 0 ? formatDistance(guide.xDistToTurn) : '';
    const distanceW = distance ? measureText(ctx, distance, t.distanceSize, weight.value) : 0;
    const road = guide.mainText || guide.roadName || '';
    const roadW = road ? Math.min(measureText(ctx, road, t.roadSize, weight.text), maxWidth) : 0;
    const eta = etaLine(ui, guide, status, maxWidth, t);
    const hasGlyph = guide.xTurnInfo > 0;
    turn = { right, maxWidth, distance, distanceW, road, eta, status, code: hasGlyph ? guide.xTurnInfo : 0 };
    right -= Math.max(hasGlyph ? distanceW + t.glyphGap : distanceW, roadW, eta.w, t.minWidth) + t.gap;
  }

  const signT = ui.tokens('speed-limit');
  const lightT = ui.tokens('traffic-light');
  const limit = speedLimit(frame);
  const signX = right - signT.radius;
  const sign = limit.value > 0 ? { ...limit, x: signX, y: baseY - signT.lift } : null;
  if (sign) right -= signT.radius * 2 + signT.gap;
  const light = sign && right - 68 < centerRight
    ? { x: signX, y: baseY - (limit.camera ? lightT.liftOverCam : lightT.liftOverSign) }
    : { x: right - 36, y: baseY - lightT.lift };
  return { turn, sign, light, baseY };
}
