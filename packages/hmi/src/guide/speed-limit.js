import { alpha } from '../core/color.js';
import { num } from '../core/number.js';
import { fillCircle } from '../core/shape.js';
import { speedLimit } from '../core/state.js';
import { drawFittedNumber, drawText, weight } from '../core/text.js';
import { layoutGuideBlock } from '../layout/guide-block.js';

export const speedLimitMeta = {
  id: 'speed-limit', name: '제한속도', group: 'guide', devices: ['c3', 'c4'], tokens: ['speed-limit'],
  summary: '실제 표지판 모양의 제한속도. 넘으면 판 전체가 진한 빨강으로 바뀌고 깜박이지 않습니다.',
};

/** 제한속도 근처에서 색이 오락가락하지 않게: 2 km/h 넘으면 켜고, 제한속도 아래로 내려와야 끈다 */
function isOver(ui, limit, t) {
  const { memory, time } = ui;
  const kph = num(ui.frame.speedKph);
  const m = memory.overLimit;
  const same = m && m.limit === limit && Math.abs(time - m.time) < 0.5;
  const over = kph > limit + t.over || !!(same && m.over && kph >= limit);
  memory.overLimit = { limit, time, over };
  return over;
}

function signPlace(ui, t) {
  if (ui.big) return layoutGuideBlock(ui).sign;
  const limit = speedLimit(ui.frame);
  return limit.value > 0 ? { ...limit, x: ui.screen.contentWidth - t.insetX, y: t.y } : null;
}

export function drawSpeedLimit(ui) {
  const { ctx } = ui;
  const t = ui.tokens('speed-limit');
  const sign = signPlace(ui, t);
  if (!sign) return;
  const { x, y } = sign;
  const face = ui.ink(t.face);
  const r = t.radius;
  const over = isOver(ui, sign.value, t);
  ctx.save();
  ctx.shadowColor = alpha(ui.color.scrim, t.shadowAlpha);
  ctx.shadowBlur = r * 0.16;
  ctx.shadowOffsetY = r * 0.03;
  fillCircle(ctx, x, y, r, face);
  ctx.shadowColor = 'transparent';
  fillCircle(ctx, x, y, r * t.ringOuter, t.ring);
  if (!over) fillCircle(ctx, x, y, r * t.ringInner, face);
  const wide = String(sign.value).length > 2 ? t.digitWidth3 : t.digitWidth;
  drawFittedNumber(ctx, sign.value, x, y, r * wide, r * t.digitWidth, over ? t.overScale : 1, over ? face : t.ink);
  ctx.restore();
  if (sign.camera && ui.big) drawText(ui, 'CAM', x, y - r * 1.24, { size: t.labelSize, weight: weight.value, color: over ? t.labelOver : t.label, align: 'center' });
}
