import { alpha } from '../core/color.js';
import { pointAt } from '../core/geometry.js';
import { clamp, num } from '../core/number.js';
import { claimSpot } from '../core/placement.js';
import { fillCircle, fillPolygon, fillRounded, linearFade } from '../core/shape.js';
import { drawText, measureText, weight } from '../core/text.js';
import { layoutLaneDock } from '../layout/lane-dock.js';
import { pathSurface } from './path-surface.js';

export const tireTrajectoryMeta = {
  id: 'tire-trajectory', name: '타이어 궤적', group: 'road', devices: ['c3', 'c4'], tokens: ['tire-trajectory'],
  summary: '길 위에 남는 바퀴 자국 두 줄. 차선에 가까워진 쪽만 색이 바뀝니다.',
};

/** 양쪽 차선까지의 거리로 얼마나 쏠렸는지 구한다. + 는 왼쪽으로 쏠림 */
export function wheelDrift(ui, scene, t) {
  const probability = (i) => num(ui.frame.laneLineProbs?.[i], 1);
  const distance = (i) => (scene.lanes[i]?.length ? Math.abs(+scene.lanes[i][0][1]) : t.laneWidth / 2);
  let left = distance(1);
  let right = distance(2);
  if (probability(1) < 0.3 && probability(2) > 0.3) left = Math.max(0.4, t.laneWidth - right);
  else if (probability(2) < 0.3 && probability(1) > 0.3) right = Math.max(0.4, t.laneWidth - left);
  const half = Math.max(1.8, left + right) / 2;
  const drift = (right - left) / 2;
  const used = Math.abs(drift) / Math.max(0.15, half - t.carHalf);
  const color = used > t.dangerAt ? t.danger : used > t.cautionAt ? t.caution : null;
  return { drift, color, ratio: clamp(drift / Math.max(0.35, half - 0.85), -1, 1) };
}

export function drawTireTrajectory(ui, scene) {
  const { ctx, frame } = ui;
  if (!frame.tireTrajectory) return;
  const t = ui.tokens('tire-trajectory');
  const surface = pathSurface(ui, scene);
  if (!surface || surface.segment.length < 3) return;
  const { projection, view } = scene;
  const { lift } = ui.tokens('path');
  const { segment, maxDistance, top, bottom } = surface;
  const info = wheelDrift(ui, scene, t);
  scene.drift = info;
  const at = (distance, side) => {
    const p = pointAt(segment, distance);
    const s = projection.mapToScreen(distance, p.y + side, p.z + lift);
    return s && Math.abs(s.x) < view.w * 4 && Math.abs(s.y) < view.h * 4 ? s : null;
  };
  for (const side of [-1, 1]) {
    const leaning = info.color && (side < 0 ? info.drift > t.minDrift : info.drift < -t.minDrift);
    const color = leaning ? info.color : t.color;
    const center = side * t.offset;
    const ribbon = projection.projectRibbon(segment, t.half, { lift, shift: center, maxDistance });
    if (ribbon.length >= 4) fillPolygon(ctx, ribbon, linearFade(ctx, 0, bottom, 0, top, [[0, alpha(color, t.near)], [0.55, alpha(color, t.mid)], [1, alpha(color, t.far)]]));
    if (!ui.big) continue; // C4 는 화면이 작아 바퀴 무늬가 뭉개진다
    for (let d = 2.2; d < Math.min(maxDistance - 0.8, t.treadFar); d += 0.62 + d * 0.035) {
      const length = 0.3 + d * 0.018;
      const notch = 0.24 + d * 0.012;
      const tread = [at(d, center - t.half), at(d + notch, center), at(d, center + t.half), at(d + length, center + t.half), at(d + length + notch, center), at(d + length, center - t.half)];
      if (tread.every(Boolean)) fillPolygon(ctx, tread, alpha(color, t.treadAlpha * clamp(1.05 - d / 38, 0.15, 1)));
    }
  }
}

/** C3: 얼마나 쏠렸는지 숫자와 눈금으로. 앞차 거리 아래 빈자리에 놓는다 */
export function drawDriftGauge(ui, scene) {
  if (!ui.big || !scene.drift) return;
  const { ctx } = ui;
  const { view, path, projection, drift, lead } = scene;
  const t = ui.tokens('tire-trajectory');
  const base = projection.mapToScreen(4.5, +path[0][1], +path[0][2] + ui.tokens('path').lift);
  if (!base) return;
  const dock = layoutLaneDock(ui);
  const x = clamp(base.x, 760, view.w - 760);
  const wanted = clamp(base.y - 10, 740, view.h - 188);
  const lowest = dock.labelY - view.y - (dock.count ? 76 : 92);
  const y = lead.textBottom > 0 ? Math.max(wanted, lead.textBottom + 62) : wanted;
  if (y > lowest + 4) return;
  const direction = drift.drift > 0.04 ? 'L' : drift.drift < -0.04 ? 'R' : 'C';
  const text = `${direction} ${Math.abs(drift.drift).toFixed(2)}m`;
  const width = Math.max(measureText(ctx, text, t.labelSize, weight.text) + 16, 176);
  const spot = claimSpot(scene.taken, { x: x - width / 2, y: Math.min(y, lowest) - t.labelSize, w: width, h: t.labelSize + 22, gap: 8, top: 680, bottom: lowest, step: 1 });
  if (!spot) return;
  const cx = spot.x + width / 2;
  const textY = spot.y + t.labelSize;
  const barY = textY + 14;
  drawText(ui, text, cx, textY, { size: t.labelSize, color: t.color, align: 'center' });
  fillRounded(ctx, cx - t.gaugeWidth / 2, barY - t.gaugeHeight / 2, t.gaugeWidth, t.gaugeHeight, t.gaugeHeight / 2, alpha(t.color, t.gaugeAlpha));
  fillRounded(ctx, cx - 1.5, barY - 6, 3, 12, 1.5, alpha(t.color, t.gaugeCenterAlpha));
  fillCircle(ctx, cx - drift.ratio * t.gaugeWidth * 0.44, barY, t.gaugeDot, drift.color || ui.color.text.secondary);
}
