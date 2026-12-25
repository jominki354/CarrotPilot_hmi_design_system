import { alpha, mixColor } from '../core/color.js';
import { pointAt } from '../core/geometry.js';
import { drawLaid } from '../core/lay.js';
import { stay } from '../core/motion.js';
import { clamp, mix, num } from '../core/number.js';
import { claimSpot } from '../core/placement.js';
import { fillCircle, fillPolygon, fillRounded, linearFade } from '../core/shape.js';
import { drawText, weight } from '../core/text.js';
import { layoutLaneDock } from '../layout/lane-dock.js';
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
  return { drift, color, ratio: clamp(drift / Math.max(0.35, half - 0.85), -1, 1) };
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
  scene.drift = info;
  const reach = Math.min(maxDistance, t.reach);
  const end = projection.mapToScreen(reach, pointAt(segment, reach).y, pointAt(segment, reach).z + lift);
  const top = clamp(end ? end.y : surface.top, surface.top, bottom - 1);
  for (const side of [-1, 1]) {
    const leaning = info.color && (side < 0 ? info.drift > t.minDrift : info.drift < -t.minDrift);
    const lean = stay(ui, `tire:${side}`, leaning ? info.color : null);
    const color = lean ? mixColor(t.color, lean.data, lean.k) : t.color;
    const strength = lean ? mix(1, t.leanBoost, lean.k) : 1;
    const layer = (at) => 1 - Math.sqrt(1 - Math.min(0.95, at * strength)); // 두 겹이 겹친 가운데가 정한 진하기가 된다
    const ink = linearFade(ctx, 0, bottom, 0, top, [[0, alpha(color, layer(t.near))], [0.55, alpha(color, layer(t.mid))], [1, alpha(color, 0)]]);
    for (const half of [t.half + t.feather, t.half]) {
      const ribbon = projection.projectRibbon(segment, half, { lift, shift: side * t.offset, maxDistance: reach });
      if (ribbon.length >= 4) fillPolygon(ctx, ribbon, ink);
    }
  }
}

/** 화면 높이 y 에서 길 한가운데의 x */
function middleAt({ left, right }, y) {
  const spot = left.map((p, i) => ({ x: (p.x + right[i].x) / 2, y: (p.y + right[i].y) / 2 }));
  const i = clamp(spot.findIndex((p) => p.y <= y), 1, spot.length - 1);
  const [a, b] = [spot[i - 1], spot[i]];
  return mix(a.x, b.x, clamp((a.y - y) / (a.y - b.y || 1), 0, 1));
}

const BOARD = 300; // 눕히기 전 판의 폭

/** C3: 얼마나 쏠렸는지 숫자와 눈금으로. 길 안에 옅게 눕혀 앞차 거리 아래 빈자리에 놓는다 */
export function drawDriftGauge(ui, scene) {
  if (!ui.big || !scene.drift || !scene.surface) return;
  const { view, projection, path, drift, lead } = scene;
  const t = ui.tokens('tire-trajectory');
  const base = projection.mapToScreen(4.5, +path[0][1], +path[0][2] + ui.tokens('path').lift);
  if (!base) return;
  const dock = layoutLaneDock(ui);
  const wanted = clamp(base.y - 10, 740, view.h - 188);
  const lowest = dock.labelY - view.y - (dock.count ? 76 : 92);
  const y = lead.textBottom > 0 ? Math.max(wanted, lead.textBottom + 62) : wanted;
  if (y > lowest + 4) return;
  const bottom = Math.min(y, lowest) + 22;
  const x = clamp(middleAt(scene.surface, bottom), 760, view.w - 760);
  const width = 176;
  const spot = claimSpot(scene.taken, { x: x - width / 2, y: bottom - t.labelHeight, w: width, h: t.labelHeight, gap: 8, top: 680, bottom: lowest, step: 1 });
  if (!spot) return;
  const direction = drift.drift > 0.04 ? 'L' : drift.drift < -0.04 ? 'R' : 'C';
  const text = `${direction} ${Math.abs(drift.drift).toFixed(2)}m`;
  const place = { middle: Math.round(spot.x + width / 2), top: Math.round(spot.y), tall: t.labelHeight, far: 1, near: 1 };
  ui.ctx.save();
  ui.ctx.globalAlpha *= t.labelAlpha;
  drawLaid(ui, 'drift', [BOARD, t.labelDepth], place, (ctx) => {
    const [cx, barY] = [BOARD / 2, t.labelBase + 16];
    drawText({ ...ui, ctx }, text, cx, t.labelBase, { size: t.labelSize, color: t.color, align: 'center' });
    fillRounded(ctx, cx - t.gaugeWidth / 2, barY - t.gaugeHeight / 2, t.gaugeWidth, t.gaugeHeight, t.gaugeHeight / 2, alpha(t.color, t.gaugeAlpha));
    fillRounded(ctx, cx - 1.5, barY - 6, 3, 12, 1.5, alpha(t.color, t.gaugeCenterAlpha));
    fillCircle(ctx, cx - drift.ratio * t.gaugeWidth * 0.44, barY, t.gaugeDot, drift.color || ui.color.text.secondary);
  });
  ui.ctx.restore();
}
