import { alpha } from '../core/color.js';
import { pointAt } from '../core/geometry.js';
import { num } from '../core/number.js';
import { linearFade } from '../core/shape.js';
import { drawText, measureText, weight } from '../core/text.js';

export const radarTargetMeta = {
  id: 'radar-target', name: '레이더 표시', group: 'road', devices: ['c3', 'c4'], tokens: ['radar-target'],
  summary: '레이더가 잡은 주변 차의 속도를 차 지붕 위에 작게 적습니다. 서로 겹쳐도 옮기지 않아 어느 차의 숫자인지 바로 압니다.',
};

/** 숫자 밑의 짧은 빛. 양끝이 사라져 도로에 녹아든다 */
function drawBar(ctx, cx, cy, half, height, color, t) {
  const glow = height * 3.2;
  ctx.save();
  ctx.fillStyle = linearFade(ctx, cx - half, cy, cx + half, cy, [[0, 0], [0.22, t.barMid], [0.5, 1], [0.78, t.barMid], [1, 0]].map(([at, k]) => [at, alpha(color, t.barAlpha * k)]));
  ctx.fillRect(cx - half, cy - height / 2, half * 2, height);
  ctx.fillStyle = linearFade(ctx, cx, cy - glow, cx, cy + glow, [[0, alpha(color, 0)], [0.5, alpha(color, t.barAlpha * t.haloAlpha)], [1, alpha(color, 0)]]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, half * 0.95, glow * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** C4 는 좁아서 속도 묶음과 표지판 자리에 걸리는 숫자를 적지 않는다 */
const HALF = 18;
const isClearOnC4 = ({ x, y }, view, top) => x >= HALF && x <= view.w - HALF && y >= top && y <= view.h - 74
  && !(x < 150 + HALF && y < 138 + top) && !(x > view.w - 84 - HALF && y < 80 + top);

function visibleTargets(ui, scene, t) {
  const { frame, big } = ui;
  const { lanes, path, projection, view } = scene;
  const ground = lanes[2]?.length > 1 ? lanes[2] : path;
  const lift = ground === path ? 1.22 : 0; // 차선 점은 이미 도로 바닥 높이다
  const lead = frame.leadOne && frame.leadOne.status !== false ? frame.leadOne : null;
  const out = [];
  for (const target of frame.radarLeads) {
    const distance = num(target?.dRel);
    if (!target || target.status === false || distance <= 2.5 || distance > 110) continue;
    if (lead && Math.abs(num(lead.dRel, -99) - distance) < 4.5 && Math.abs(num(lead.yRel, -99) - num(target.yRel)) < 1.5) continue; // 앞차 박스와 같은 차
    const still = Math.hypot(num(target.vLead), num(target.vLat)) <= t.stillSpeed;
    const at = projection.mapToScreen(distance, -num(target.yRel), pointAt(ground, distance).z + lift - (still ? t.stillHeight : t.carHeight), big);
    if (!at) continue;
    const inside = big
      ? at.x >= view.x + 56 && at.x <= view.x + view.w - 56 && at.y >= 190 && at.y <= view.h - 250
      : isClearOnC4(at, view, t.rowHeight);
    if (inside) out.push({ target, distance, still, at });
  }
  return out.sort((a, b) => b.distance - a.distance); // 겹치면 가까운 차가 위에 온다
}

export function drawRadarTarget(ui, scene) {
  const { ctx, frame, big } = ui;
  const mode = Math.round(num(frame.showRadarInfo));
  if (mode <= 0 || !frame.radarLeads?.length) return;
  const t = ui.tokens('radar-target');
  for (const { target, distance, still, at } of visibleTargets(ui, scene, t)) {
    if (still && big && mode < 3) continue;
    const speed = num(target.vLead);
    const oncoming = !still && speed < 0;
    const color = oncoming ? t.oncoming : !still && speed < frame.vEgoMps - t.closing ? t.caution : t.color;
    const kph = `${oncoming ? '-' : ''}${Math.round(Math.abs(speed * 3.6))}`;
    const text = still ? '*' : big && mode === 2 ? `${kph}·${Math.round(distance)}m` : kph;
    const width = measureText(ctx, text, t.size, weight.value);
    const bottom = at.y - t.above;
    drawBar(ctx, at.x, bottom + t.bar, Math.max(t.barMin, width * 0.55), t.bar, color, t);
    drawText(ui, text, at.x, bottom - t.rowHeight * 0.22, { size: t.size, weight: weight.value, color, align: 'center' });
  }
}
