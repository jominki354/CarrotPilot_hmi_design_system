import { pointAt } from '../core/geometry.js';
import { holdValue } from '../core/motion.js';
import { clamp, num } from '../core/number.js';
import { claimSpot } from '../core/placement.js';
import { drawText, measureText, weight } from '../core/text.js';
import { drawCarFrame } from './car-frame.js';

export const secondLeadMeta = {
  id: 'second-lead', name: '앞앞차', group: 'road', devices: ['c3'], tokens: ['second-lead'],
  summary: '앞차 너머의 두 번째 차. 주의가 아니라 정보이므로 늘 아이보리로 작게 그립니다.',
};

export function drawSecondLead(ui, scene) {
  const { ctx, frame, big } = ui;
  const lead = frame.leadTwo;
  if (!big || !lead || lead.status === false) return;
  const t = ui.tokens('second-lead');
  const common = ui.tokens('lead-box');
  const distance = num(lead.dRel);
  if (distance <= 2 || (frame.leadOne && distance <= +frame.leadOne.dRel + t.minGap)) return;
  const { path, projection, view } = scene;
  const p = pointAt(path, distance);
  const side = -num(lead.yRel);
  const left = projection.mapToScreen(distance, side - t.carHalf, p.z + 1.16);
  const right = projection.mapToScreen(distance, side + t.carHalf, p.z + 1.16);
  if (!left || !right) return;
  const y = (left.y + right.y) / 2;
  const x = (left.x + right.x) / 2;
  const half = Math.max(t.minHalf, Math.abs(right.x - left.x) * 0.52);
  const top = y - clamp(half * 1.4, t.minHeight, t.maxHeight);
  drawCarFrame(ui, { x, y, half, top }, {
    t, color: t.color, middle: 0.55, inside: [[0, t.color, t.tintNear], [0.45, t.color, t.tintMid], [1, t.color, 0]], stroke: t.stroke, radius: t.radius, minHeight: common.minBoxHeight,
    shadow: { alpha: common.shadowAlpha, blur: common.shadowBlur, y: common.shadowY },
  });

  const text = `${holdValue(ui, 'secondMeters', distance, common.digitInterval / 1000, common.digitJump).toFixed(1)}m`;
  const width = measureText(ctx, text, t.size, weight.text);
  const clashes = top - 70 < scene.lead.top + 12 && top + 4 > scene.lead.top - 12; // 앞차 윗변과 겹치면 그 위로
  const spot = claimSpot(scene.taken, { x: x - width / 2, y: clashes ? scene.lead.top - 72 : top - 64, w: width + 8, h: 60, gap: 8, top: 210, bottom: view.h - 280 });
  if (spot && (!scene.lead.drawn || scene.lead.y - y > 64)) drawText(ui, text, spot.x + width / 2, spot.y + 48, { size: t.size, color: t.color, align: 'center' });
}
