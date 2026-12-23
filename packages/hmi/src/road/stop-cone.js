import { alpha } from '../core/color.js';
import { pointAt } from '../core/geometry.js';
import { clamp, mix, num } from '../core/number.js';
import { fillRounded, linearFade } from '../core/shape.js';

export const stopConeMeta = {
  id: 'stop-cone', name: '정지 콘', group: 'road', devices: ['c3', 'c4'], tokens: ['stop-cone'],
  summary: '멈춰 있는 물체를 잡았을 때 그 자리에 받침 달린 콘을 세웁니다.',
};

/* 콘 모양. 폭 1, 바닥 가운데가 원점인 비율이다 */
const TOP = 0.075; // 꼭대기 반폭
const FOOT = 0.33; // 받침에 닿는 곳의 반폭
const CURVE = 0.3; // 몸통이 둥글게 보이는 정도 (반폭 대비)
const PLATE = 0.13; // 받침 두께
const BANDS = [[0.2, 0.42], [0.6, 0.76]]; // 흰 띠. 몸통 아래에서 위로

/** 몸통에서 아래 from ~ to 높이만큼. 위아래 변이 둥글게 휘어 원뿔로 보인다 */
function bodySlice(ctx, x, foot, height, w, from, to) {
  const half = (u) => mix(FOOT, TOP, u) * w;
  const y = (u) => foot - height * u;
  ctx.beginPath();
  ctx.moveTo(x - half(from), y(from));
  ctx.ellipse(x, y(from), half(from), half(from) * CURVE, 0, Math.PI, 0, true);
  ctx.lineTo(x + half(to), y(to));
  ctx.ellipse(x, y(to), half(to), half(to) * CURVE, 0, 0, Math.PI, to === 1);
  ctx.closePath();
}

function drawCone(ctx, x, y, w, h, t) {
  const plate = w * PLATE;
  const foot = y - plate * 1.15;
  const height = h - plate * 1.15 - TOP * w * CURVE;
  ctx.save();
  ctx.fillStyle = alpha(t.shade, t.contactAlpha);
  ctx.beginPath();
  ctx.ellipse(x, y - plate * 0.2, w * 0.58, plate * 0.75, 0, 0, Math.PI * 2);
  ctx.fill();

  // 받침: 뒤가 좁은 윗면과 앞면
  fillRounded(ctx, x - w / 2, y - plate, w, plate, plate * 0.4, t.color);
  fillRounded(ctx, x - w / 2, y - plate, w, plate, plate * 0.4, alpha(t.shade, t.shadeAlpha));
  ctx.beginPath();
  ctx.moveTo(x - w * 0.4, y - plate * 1.9);
  ctx.lineTo(x + w * 0.4, y - plate * 1.9);
  ctx.lineTo(x + w * 0.49, y - plate * 0.75);
  ctx.lineTo(x - w * 0.49, y - plate * 0.75);
  ctx.closePath();
  ctx.fillStyle = t.color;
  ctx.fill();

  bodySlice(ctx, x, foot, height, w, 0, 1);
  ctx.fillStyle = t.color;
  ctx.fill();
  for (const [from, to] of BANDS) {
    bodySlice(ctx, x, foot, height, w, from, to);
    ctx.fillStyle = t.stripe;
    ctx.fill();
  }
  bodySlice(ctx, x, foot, height, w, 0, 1);
  ctx.fillStyle = linearFade(ctx, x - w * FOOT, 0, x + w * FOOT, 0, [
    [0, alpha(t.shade, t.shadeAlpha * 0.35)], [0.3, alpha(t.stripe, t.shine)], [0.52, alpha(t.stripe, 0)], [0.53, alpha(t.shade, 0)], [1, alpha(t.shade, t.shadeAlpha)],
  ]);
  ctx.fill();
  ctx.restore();
}

export function drawStopCone(ui, scene) {
  const { ctx, frame, big } = ui;
  if (!frame.stopObject?.visible) return;
  const t = ui.tokens('stop-cone');
  const { path, projection, view } = scene;
  const distance = clamp(num(frame.stopObject.dRel, 3), 2, 30);
  const p = pointAt(path, distance);
  const base = projection.mapToScreen(distance, p.y, p.z + ui.tokens('path').lift);
  if (!base) return;
  const w = mix(t.width, t.widthFar, clamp((distance - t.nearAt) / (t.farAt - t.nearAt), 0, 1));
  const h = w * t.ratio;
  const x = clamp(base.x, w, view.w - w);
  const y = big ? clamp(base.y, 180, view.h - 160) : clamp(base.y, 76, view.h - 48);
  scene.taken.push({ x: x - w / 2, y: y - h, w, h });
  scene.cone = { left: x - w / 2 - 12, right: x + w / 2 + 12, top: y - h, bottom: y + 8 };
  drawCone(ctx, x, y, w, h, t);
}
