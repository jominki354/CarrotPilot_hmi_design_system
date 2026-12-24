/*
 * 차로 화살표. 방향마다 줄기와 촉을 한 윤곽으로 그려 작은 칸에서도 뭉개지지 않는다.
 * 좌표는 칸 가운데가 0, 위가 -1. 방향 값: 1 유턴 · 2 좌회전 · 4 왼쪽 앞 · 8 직진 · 16 오른쪽 앞 · 32 우회전
 */
import { fillRounded } from '../core/shape.js';

const mirror = ({ stem, tip }) => ({ stem: stem.map(([x, y]) => [-x, y]), tip: [-tip[0], tip[1]] });
const withMirrors = (shapes) => ({ ...shapes, 2: mirror(shapes[32]), 4: mirror(shapes[16]) });

const ALONE = withMirrors({
  1: { stem: [[0.4, 1], [0.4, -0.3], [0.3, -0.56], [0, -0.68], [-0.3, -0.56], [-0.4, -0.3], [-0.4, 0.06]], tip: [-0.4, 0.58] },
  8: { stem: [[0, 1], [0, -0.42]], tip: [0, -1] },
  16: { stem: [[0, 1], [0, 0.34], [0.36, -0.28]], tip: [0.66, -0.8] },
  32: { stem: [[0, 1], [0, 0.1], [0.05, -0.06], [0.2, -0.12], [0.34, -0.12]], tip: [0.88, -0.12] },
});
// 직진과 함께일 때는 곁가지를 직진 촉 아래로 내려 서로 붙지 않게 한다
const BESIDE_STRAIGHT = withMirrors({
  16: { stem: [[0, 1], [0, 0.52], [0.52, 0.02]], tip: [0.92, -0.36] },
  32: { stem: [[0, 1], [0, 0.16], [0.42, 0.16]], tip: [0.94, 0.16] },
});
// 유턴 + 좌회전: 한 줄기에서 위는 좌회전, 아래는 유턴
const UTURN_LEFT = 3;
const UTURN_AND_LEFT = {
  1: { stem: [[0.48, 0.08], [-0.3, 0.08], [-0.3, 0.4]], tip: [-0.3, 0.94] },
  2: { stem: [[0.48, 1], [0.48, -0.56], [-0.02, -0.56]], tip: [-0.56, -0.56] },
};

function shapeFor(code, bit) {
  if (code === UTURN_LEFT) return UTURN_AND_LEFT[bit];
  return (code & 8 && BESIDE_STRAIGHT[bit]) || ALONE[bit];
}

/** 한쪽으로만 꺾이는 화살표는 줄기를 반대쪽으로 밀어 칸 가운데에 온다 */
function shiftFor(code, bits, left, right) {
  if (code === UTURN_LEFT || code === 1 || left === right) return 0;
  return left ? 0.24 : -0.24;
}

export function drawLaneArrow(ctx, code, cx, cy, height, color) {
  const bits = code > 0 && code <= 0x3f ? [1, 2, 4, 8, 16, 32].filter((b) => code & b) : [];
  const unit = height / 2;
  if (!bits.length) {
    fillRounded(ctx, cx - unit * 0.3, cy - unit * 0.1, unit * 0.6, unit * 0.2, unit * 0.1, color);
    return;
  }
  const several = bits.length > 1;
  const left = bits.some((b) => b & 7);
  const right = bits.some((b) => b & 48);
  const x0 = cx + shiftFor(code, bits, left, right) * unit;
  const half = unit * (several ? 0.32 : 0.4);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  for (const bit of bits) {
    const { stem, tip } = shapeFor(code, bit);
    const points = stem.map(([x, y]) => [x0 + x * unit, cy + y * unit]);
    const end = points[points.length - 1];
    const before = points[points.length - 2];
    const point = [x0 + tip[0] * unit * (left && right ? 0.86 : 1), cy + tip[1] * unit];
    const length = Math.hypot(point[0] - end[0], point[1] - end[1]) || 1;
    const nx = (-(point[1] - end[1]) / length) * half;
    const ny = ((point[0] - end[0]) / length) * half;
    const last = Math.hypot(end[0] - before[0], end[1] - before[1]) || 1;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineTo(end[0] + ((end[0] - before[0]) / last), end[1] + ((end[1] - before[1]) / last));
    ctx.lineWidth = unit * (several ? 0.25 : 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(...point);
    ctx.lineTo(end[0] + nx, end[1] + ny);
    ctx.lineTo(end[0] - nx, end[1] - ny);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}
