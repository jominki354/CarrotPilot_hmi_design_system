import { alpha, mixColor } from '../core/color.js';
import { withinReach } from '../core/geometry.js';
import { stay } from '../core/motion.js';
import { clamp, mix, num } from '../core/number.js';
import { fillPolygon, linearFade } from '../core/shape.js';
import { pathSurface } from './path-surface.js';

export const tireTrajectoryMeta = {
  id: 'tire-trajectory', name: '타이어 궤적', group: 'road', devices: ['c3', 'c4'], tokens: ['tire-trajectory'],
  summary: '바퀴가 지나갈 옅은 두 줄. 차선에 가까워진 쪽만 색이 들어옵니다.',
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
  return { drift, color };
}

export function drawTireTrajectory(ui, scene) {
  const { ctx, frame } = ui;
  if (!frame.tireTrajectory) return;
  const t = ui.tokens('tire-trajectory');
  const surface = pathSurface(ui, scene);
  if (!surface || surface.segment.length < 3) return;
  const { projection } = scene;
  const { lift } = ui.tokens('path');
  const { segment, maxDistance, bottom } = surface;
  const info = wheelDrift(ui, scene, t);
  if (scene.leaving > 0) info.color = null; // 스스로 차선을 넘는 것은 쏠린 것이 아니다
  const reach = Math.min(maxDistance, t.reach);
  const line = withinReach(segment, reach);
  const last = line.at(-1);
  const end = projection.mapToScreen(+last[0], +last[1], +last[2] + lift);
  const top = clamp(end ? end.y : surface.top, surface.top, bottom - 1);
  for (const side of [-1, 1]) {
    const leaning = info.color && (side < 0 ? info.drift > t.minDrift : info.drift < -t.minDrift);
    const lean = stay(ui, `tire:${side}`, leaning ? info.color : null);
    const color = lean ? mixColor(t.color, lean.data, lean.k) : t.color;
    const strength = lean ? mix(1, t.leanBoost, lean.k) : 1;
    const layer = (at) => 1 - Math.sqrt(1 - Math.min(0.95, at * strength)); // 두 겹이 겹친 가운데가 정한 진하기가 된다
    const ink = linearFade(ctx, 0, bottom, 0, top, [[0, alpha(color, layer(t.near))], [0.55, alpha(color, layer(t.mid))], [1, alpha(color, 0)]]);
    for (const half of [t.half + t.feather, t.half]) {
      const ribbon = projection.projectRibbon(line, half, { lift, shift: side * t.offset });
      if (ribbon.length >= 4) fillPolygon(ctx, ribbon, ink);
    }
  }
}
