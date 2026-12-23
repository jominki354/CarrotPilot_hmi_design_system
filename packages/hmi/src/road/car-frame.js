/* 앞차와 앞앞차가 함께 쓰는 네 변짜리 테두리 */
import { alpha } from '../core/color.js';
import { fillRounded, linearFade, strokeRounded } from '../core/shape.js';

const vertical = (ctx, bottom, top, color, [near, mid, far]) => linearFade(ctx, 0, bottom, 0, top, [[0, alpha(color, near)], [mid[0], alpha(color, mid[1])], [1, alpha(color, far)]]);

/**
 * @param box {x, y, half, top}
 * @param style {color, stroke, radius, minHeight, t, bar?, slot?}  slot = 아래 변에서 숫자가 들어갈 폭
 */
export function drawCarFrame(ui, box, style) {
  const { ctx } = ui;
  const { color, stroke, t } = style;
  const height = Math.max(style.minHeight, box.y - box.top);
  const top = box.y - height;
  const left = box.x - box.half;
  const right = box.x + box.half;
  ctx.save();
  fillRounded(ctx, left, top, box.half * 2, height, style.radius, vertical(ctx, box.y, top, color, [t.tintNear, [0.45, t.tintMid], 0]));
  const ink = vertical(ctx, box.y, top, color, [t.strokeBottom, [0.55, t.strokeMid], t.strokeTop]);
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
