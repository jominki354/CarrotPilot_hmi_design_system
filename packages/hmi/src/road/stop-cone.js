import { pointAt } from '../core/geometry.js';
import { clamp, num } from '../core/number.js';

export const stopConeMeta = {
  id: 'stop-cone', name: '정지 콘', group: 'road', devices: ['c3', 'c4'], tokens: ['stop-cone'],
  summary: '멈춰 있는 물체를 잡았을 때 그 자리에 콘을 세웁니다.',
};

const polygon = (ctx, points, fill) => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
};

export function drawStopCone(ui, scene) {
  const { ctx, frame, big } = ui;
  if (!frame.stopObject?.visible) return;
  const t = ui.tokens('stop-cone');
  const { path, projection, view } = scene;
  const distance = clamp(num(frame.stopObject.dRel, 3), 2, 30);
  const p = pointAt(path, distance);
  const base = projection.mapToScreen(distance, p.y, p.z + ui.tokens('path').lift);
  if (!base) return;
  const w = t.width;
  const h = w * t.ratio;
  const x = clamp(base.x, w, view.w - w);
  const y = big ? clamp(base.y, 180, view.h - 160) : clamp(base.y, 76, view.h - 48);
  scene.taken.push({ x: x - w / 2, y: y - h, w, h });
  scene.cone = { left: x - w / 2 - 12, right: x + w / 2 + 12, top: y - h, bottom: y + 8 };
  polygon(ctx, [[x, y - h], [x + w * 0.42, y], [x - w * 0.42, y]], t.color);
  const stripeTop = y - h * 0.56;
  const stripeBottom = y - h * 0.36;
  polygon(ctx, [[x - w * 0.18, stripeTop], [x + w * 0.18, stripeTop], [x + w * 0.27, stripeBottom], [x - w * 0.27, stripeBottom]], t.stripe);
}
