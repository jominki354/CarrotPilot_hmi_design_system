/* 앞차와 앞앞차가 함께 쓰는 네 변짜리 테두리 */
import { alpha, mixColor } from '../core/color.js';
import { fillRounded, linearFade, strokeRounded } from '../core/shape.js';

const vertical = (ctx, bottom, top, stops) => linearFade(ctx, 0, bottom, 0, top, stops.map(([at, color, a]) => [at, alpha(color, a)]));

/**
 * @param box {x, y, half, top}
 * @param style {color, light?, middle, stroke, radius, minHeight, t, inside, halo?, bar?, slot?}
 *   color·light = 테두리 아래와 위의 색, middle = 가운데 진하기가 놓이는 높이, inside = 안쪽에 까는 [[아래 0 ~ 위 1, 색, 진하기]]
 *   halo = 테두리 밑에 한 겹 더 긋는 옅은 선과 거기서 번지는 빛 {width, line, glow, blur}, slot = 아래 변에서 비울 폭
 */
export function drawCarFrame(ui, box, style) {
  const { ctx } = ui;
  const { color, light = color, middle, stroke, halo, t } = style;
  const height = Math.max(style.minHeight, box.y - box.top);
  const top = box.y - height;
  const left = box.x - box.half;
  const right = box.x + box.half;
  ctx.save();
  fillRounded(ctx, left, top, box.half * 2, height, style.radius, vertical(ctx, box.y, top, style.inside));
  if (halo) {
    ctx.save();
    ctx.shadowColor = alpha(color, halo.glow);
    ctx.shadowBlur = halo.blur;
    strokeRounded(ctx, left, top, box.half * 2, height, style.radius, alpha(color, halo.line), halo.width);
    ctx.restore();
  }
  const ink = vertical(ctx, box.y, top, [[0, color, t.strokeBottom], [middle, mixColor(color, light, middle), t.strokeMid], [1, light, t.strokeTop]]);
  if (style.shadow) {
    ctx.shadowColor = alpha(ui.color.scrim, style.shadow.alpha);
    ctx.shadowBlur = style.shadow.blur;
    ctx.shadowOffsetY = style.shadow.y;
  }
  if (style.slot === undefined) {
    strokeRounded(ctx, left, top, box.half * 2, height, style.radius, ink, stroke);
    if (style.bar) {
      ctx.shadowColor = 'transparent';
      const width = Math.max(box.half * 1.48, box.half * 2 - style.radius * 2.2);
      fillRounded(ctx, box.x - width / 2, box.y - style.bar / 2, width, style.bar, style.bar / 2, alpha(color, 0.98));
    }
    ctx.restore();
    return;
  }
  // 아래 변 가운데를 숫자 폭만큼 비운다. 박스가 숫자보다 좁으면 숫자가 아래 변을 대신한다
  const half = style.slot / 2;
  const r = Math.min(style.radius, box.half * 0.4);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(box.x - half, box.y);
  ctx.arcTo(left, box.y, left, box.y - r, r);
  ctx.arcTo(left, top, left + r, top, r);
  ctx.arcTo(right, top, right, top + r, r);
  ctx.arcTo(right, box.y, right - r, box.y, r);
  ctx.lineTo(box.x + half, box.y);
  if (half < 1) ctx.closePath();
  ctx.strokeStyle = alpha(t.under, t.underAlpha);
  ctx.lineWidth = stroke + t.underGrow;
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = stroke;
  ctx.stroke();
  ctx.restore();
}
