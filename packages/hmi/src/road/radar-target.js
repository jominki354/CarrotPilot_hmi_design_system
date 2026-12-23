import { alpha } from '../core/color.js';
import { pointAt } from '../core/geometry.js';
import { clamp, num } from '../core/number.js';
import { claimSpot } from '../core/placement.js';
import { linearFade } from '../core/shape.js';
import { drawText, measureText, weight } from '../core/text.js';

export const radarTargetMeta = {
  id: 'radar-target', name: '레이더 표시', group: 'road', devices: ['c3', 'c4'], tokens: ['radar-target'],
  summary: '레이더가 잡은 주변 차의 속도를 차 지붕 위에 적습니다. 판을 깔지 않아 그 차가 가려지지 않습니다.',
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
      : at.x >= -360 && at.x <= view.w + 360 && at.y >= -40 && at.y <= view.h + 40;
    if (inside) out.push({ target, distance, still, at });
  }
  return out.sort((a, b) => a.distance - b.distance);
}

export function drawRadarTarget(ui, scene) {
  const { ctx, frame, big } = ui;
  const mode = Math.round(num(frame.showRadarInfo));
  if (mode <= 0 || !frame.radarLeads?.length || (frame.alert && !big)) return;
  const t = ui.tokens('radar-target');
  const { view } = scene;
  const margin = big ? 28 : 10;
  for (const { target, distance, still, at } of visibleTargets(ui, scene, t)) {
    if (still && big && mode < 3) continue;
    const speed = num(target.vLead);
    const color = !still && speed < frame.vEgoMps - t.closing ? t.caution : t.color;
    const kph = Math.round(Math.abs(speed * 3.6));
    const text = still ? '*' : big && mode === 2 ? `${kph}·${Math.round(distance)}m` : String(kph);
    const width = measureText(ctx, text, t.size, weight.value);
    const spot = claimSpot(scene.taken, {
      x: clamp(at.x - width / 2, view.x + margin, view.x + view.w - width - margin),
      y: clamp(at.y - t.rowHeight - (big ? 6 : 2), big ? 190 : 80, view.h - t.rowHeight - (big ? 250 : 94)),
      w: width + 12, h: t.rowHeight, gap: t.gap, top: big ? 186 : 78, bottom: view.h - t.rowHeight - (big ? 248 : 92),
    });
    if (!spot) continue;
    const cx = spot.x + (width + 12) / 2;
    drawBar(ctx, cx, spot.y + t.rowHeight + t.bar, Math.max(t.barMin, width * 0.55), t.bar, color, t);
    drawText(ui, text, cx, spot.y + t.rowHeight * 0.78, { size: t.size, weight: weight.value, color, align: 'center' });
  }
}
