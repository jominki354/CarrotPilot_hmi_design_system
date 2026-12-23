import { alpha } from './color.js';

const FALL = 4.5;
const EDGE = Math.exp(-FALL);

/** 가운데가 밝고 끝이 완전히 사라지는 타원 빛. 화면의 모든 빛이 이 한 가지 모양을 쓴다 */
export function drawGlow(ctx, cx, cy, radiusX, radiusY, color, strength) {
  if (strength < 0.004) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(radiusX, radiusY);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    gradient.addColorStop(u, alpha(color, strength * Math.max(0, (Math.exp(-FALL * u * u) - EDGE) / (1 - EDGE))));
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
