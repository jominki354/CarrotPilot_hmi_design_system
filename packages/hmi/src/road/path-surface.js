/* 경로와 타이어 궤적이 함께 쓰는 길 모양. 한 프레임에 한 번만 계산한다 */
import { farEnd, pointAt, verticalRange } from '../core/geometry.js';
import { clamp, num } from '../core/number.js';

export function pathSurface(ui, scene) {
  if (scene.surface !== undefined) return scene.surface;
  scene.surface = null;
  const t = ui.tokens('path');
  const { path, projection } = scene;
  if (path.length < 2) return null;
  const lead = ui.frame.leadOne;
  const leadDistance = lead && lead.status !== false ? num(lead.dRel, null) : null;
  const reach = clamp(farEnd(path), 10, 95) - 2;
  const stopsAtLead = leadDistance !== null && leadDistance > 2;
  const maxDistance = stopsAtLead ? clamp(leadDistance - t.leadGap, 3, reach) : reach;
  const segment = path.filter((p) => +p[0] >= 0 && +p[0] <= maxDistance);
  if (stopsAtLead && segment.length && farEnd(segment) < maxDistance) {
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
