import { alpha } from '../core/color.js';
import { farEnd, pointAt } from '../core/geometry.js';
import { easeOut, lingering, presence } from '../core/motion.js';
import { clamp, mix, num } from '../core/number.js';
import { fillPolygon, strokeLine } from '../core/shape.js';
import { blindspotColor } from '../core/state.js';

export const blindspotMeta = {
  id: 'blindspot', name: 'BSD', group: 'safety', devices: ['c3', 'c4'], tokens: ['blindspot'],
  summary: '옆 차가 있는 쪽 차선에서 빛이 피어오릅니다. 위로 갈수록 사라져 옆 차가 그대로 보입니다.',
};

const LIFT = 1.22; // 길의 높이를 바닥으로 내리는 값 m
const SIDES = [{ name: 'left', direction: -1, lane: 1 }, { name: 'right', direction: 1, lane: 2 }];

function drawSide(ui, scene, side, state, t) {
  const { ctx } = ui;
  const { projection, view, lanes, path } = scene;
  const lane = lanes[side.lane];
  // 차선을 놓치거나 스스로 옮기는 동안에는 길을 따라 선다. 넘어가는 차선에 붙이면 벽이 내 앞을 가로지르고 옆 차선으로 튄다
  const reachOf = (line) => Math.min(clamp(farEnd(line), 12, 38), t.far);
  const end = side.onPath < 1 ? mix(reachOf(lane), reachOf(path), side.onPath) : reachOf(path);
  const reach = end - t.near;
  const color = blindspotColor(ui, state.data);

  const foot = (distance) => {
    const p = pointAt(path, distance);
    const onPath = [p.y + side.direction * t.pathOffset, p.z + LIFT];
    if (side.onPath >= 1) return onPath;
    const q = pointAt(lane, distance);
    return [q.y + side.direction * t.laneOffset, q.z].map((v, i) => mix(v, onPath[i], side.onPath));
  };
  const wall = (distance, height) => {
    const [y, z] = foot(distance);
    const s = projection.mapToScreen(distance, y, z - height, false);
    return s && s.x >= -view.w && s.x <= view.w * 2 && s.y >= -view.h && s.y <= view.h * 2 ? s : null;
  };
  const trace = (height) => {
    const out = [];
    for (let d = t.near; ; d += d < 6 ? 0.35 : d < 12 ? 0.8 : 1.6) {
      const p = wall(Math.min(d, end), height);
      if (p) out.push(p);
      if (d >= end) return out;
    }
  };

  // 켜지는 동안 빛의 앞머리가 내 차 옆에서 앞으로 나아간다. 멀수록 옅다
  const grow = state.p !== null && state.on ? easeOut(state.p) : 1;
  const front = t.near + reach * grow * 1.6;
  const strengthAt = (d) => (1 - Math.pow((d - t.near) / reach, 2.2)) * clamp((front - d) / (0.45 * front), 0, 1);
  const ground = Array.from({ length: 15 }, (_, i) => t.near + reach * Math.pow(i / 14, 1.8)).map((d) => ({ d, p: wall(d, 0) })).filter((g) => g.p);
  if (ground.length < 2) return;
  const from = ground[0].p;
  const to = ground[ground.length - 1].p;
  const paint = (a) => {
    const vx = to.x - from.x;
    const vy = to.y - from.y;
    const length = vx * vx + vy * vy || 1;
    const gradient = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
    for (const { d, p } of ground) gradient.addColorStop(clamp(((p.x - from.x) * vx + (p.y - from.y) * vy) / length, 0, 1), alpha(color, a * strengthAt(d)));
    return gradient;
  };

  ctx.save();
  ctx.globalAlpha *= presence(state);
  const base = trace(0);
  for (let i = 1; i <= t.steps; i++) {
    const upper = trace(t.rise * Math.pow(i / t.steps, 1.7));
    if (base.length > 1 && upper.length > 1) fillPolygon(ctx, base.concat(upper.reverse()), paint(t.veilAlpha));
  }
  strokeLine(ctx, base, alpha(t.under, t.underAlpha * grow), t.underLine);
  strokeLine(ctx, base, paint(1), t.line);
  ctx.restore();
}

/** @param scene.blindspots [왼쪽, 오른쪽] 의 나타남 상태 */
export function drawBlindspot(ui, scene) {
  if (scene.path.length < 3) return;
  const t = ui.tokens('blindspot');
  SIDES.forEach((side, i) => {
    const seen = scene.lanes[side.lane]?.length >= 4;
    const lost = !seen || num(ui.frame.laneLineProbs?.[side.lane]) < 0.25;
    const onPath = seen ? Math.max(scene.leaving, lingering(ui, `wall:${side.name}`, lost, 0.3, 0.35)) : 1;
    if (scene.blindspots[i]) drawSide(ui, scene, { ...side, onPath }, scene.blindspots[i], t);
  });
}
