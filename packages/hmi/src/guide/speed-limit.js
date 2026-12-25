import { alpha } from '../core/color.js';
import { holdValue, presence, stay } from '../core/motion.js';
import { num } from '../core/number.js';
import { fillCircle } from '../core/shape.js';
import { speedLimit } from '../core/state.js';
import { drawBadge, drawFittedNumber, drawText, weight } from '../core/text.js';
import { layoutGuideBlock } from '../layout/guide-block.js';

export const speedLimitMeta = {
  id: 'speed-limit', name: '제한속도', group: 'guide', devices: ['c3', 'c4'], tokens: ['speed-limit'],
  summary: '실제 표지판 모양의 제한속도. 표지판은 바뀌지 않고, 넘으면 위에 넘은 만큼(+11)을 적습니다. 카메라 앞에서는 CAM 위에 빨간 판으로 적습니다.',
};

/** 제한속도 근처에서 넘은 표시가 오락가락하지 않게: 2 km/h 넘으면 켜고, 제한속도 아래로 내려와야 끈다 */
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

/** 표지판 위 글자. 카메라 앞이면 CAM 이 늘 같은 자리에 있고, 넘은 만큼은 그 위에 쌓는다 */
function drawLabel(ui, sign, over, x, y, t) {
  const style = { size: t.labelSize, weight: weight.value, align: 'center' };
  const extra = holdValue(ui, 'overBy', Math.round(num(ui.frame.speedKph) - sign.value), t.overInterval / 1000, t.overJump);
  const label = stay(ui, 'overText', over && extra > 0 ? { text: `+${extra}`, camera: !!sign.camera } : null);
  const shown = label && presence(label) > 0.01 ? { ...style, alpha: presence(label) } : null;
  if (shown && label.data.camera) drawBadge(ui, label.data.text, x, y - t.overRise, shown);
  else if (shown) drawText(ui, label.data.text, x, y, { ...shown, color: t.labelOver });
  if (sign.camera && !(shown && !label.data.camera)) drawText(ui, 'CAM', x, y, { ...style, color: t.label });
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
  fillCircle(ctx, x, y, r * t.ringInner, face);
  const wide = String(sign.value).length > 2 ? t.digitWidth3 : t.digitWidth;
  drawFittedNumber(ctx, sign.value, x, y, r * wide, r * t.digitWidth, t.ink);
  ctx.restore();
  if (ui.big) drawLabel(ui, sign, over, x, y - r * t.labelLift, t);
}
