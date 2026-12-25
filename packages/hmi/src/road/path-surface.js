/* 경로와 타이어 궤적이 함께 쓰는 길 모양. 한 프레임에 한 번만 계산한다 */
import { farEnd, pointAt, smoothLine, verticalRange } from '../core/geometry.js';
import { clamp, mix, num } from '../core/number.js';

const FARTHEST = 110; // 앞차가 없을 때 길이 닿는다고 보는 거리 m

/**
 * 앞차에 맞춘 길이 뻗는 거리. 앞차가 잡히거나 사라져도 길 끝이 한 번에 바뀌지 않고 미끄러진다.
 * 멀수록 화면에서 작게 움직이므로 1/거리로 다듬는다. 가까워질 때는 빠르고 멀어질 때는 느리다
 */
export function pathReach(ui) {
  const { memory, time } = ui;
  const lead = ui.frame.leadOne;
  const distance = lead && lead.status !== false ? num(lead.dRel) : 0;
  const want = 1 / (distance > 2 ? Math.min(distance, FARTHEST) : FARTHEST);
  const m = memory.pathReach;
  if (!m || time < m.time || time - m.time > 0.3) memory.pathReach = { near: want, time };
  else if (time > m.time) Object.assign(m, { near: mix(m.near, want, want > m.near ? 0.4 : 0.16), time });
  return 1 / memory.pathReach.near;
}

export function pathSurface(ui, scene) {
  if (scene.surface !== undefined) return scene.surface;
  scene.surface = null;
  const t = ui.tokens('path');
  const { path, projection } = scene;
  if (path.length < 2) return null;
  const maxDistance = clamp(pathReach(ui) - t.leadGap, 3, clamp(farEnd(path), 10, 95) - 2);
  const segment = smoothLine(path.filter((p) => +p[0] >= 0 && +p[0] <= maxDistance));
  if (segment.length && farEnd(segment) < maxDistance) {
    const end = pointAt(path, maxDistance);
    segment.push([maxDistance, end.y, end.z]);
  }
  if (segment.length < 2) return null;
  const outer = projection.projectPath(segment, t.outerWidth, t.lift);
  const middle = projection.projectPath(segment, t.width, t.lift);
  if (outer.length < 4 || middle.length < 4) return null;
  const half = Math.floor(middle.length / 2);
  scene.surface = { segment, maxDistance, middle, left: middle.slice(0, half), right: middle.slice(half).reverse(), ...verticalRange(outer) };
  return scene.surface;
}
