import { alpha, mixColor } from '../core/color.js';
import { projectLine } from '../core/geometry.js';
import { easeOut } from '../core/motion.js';
import { mix, num } from '../core/number.js';
import { fillPolygon, linearFade, strokeLine } from '../core/shape.js';
import { driveState, isDriving } from '../core/state.js';
import { pathSurface } from './path-surface.js';

export const pathMeta = {
  id: 'path', name: '경로', group: 'road', devices: ['c3', 'c4'], tokens: ['path'],
  summary: '차가 갈 길. 당근이 운전하면 당근색으로 물들고, 꺼져도 길 모양은 남습니다.',
};

const DISTANCE = ['Near', 'Mid', 'Far'];

/** laneless: 길 폭의 가장자리로 갈수록 진해지는 띠 */
function lanelessStrips(surface, t) {
  const { left, right } = surface;
  const between = (u) => left.map((p, i) => ({ x: mix(p.x, right[i].x, u), y: mix(p.y, right[i].y, u) }));
  const strips = [];
  for (let i = 1; i <= t.edgeSteps; i++) {
    const u = i * t.edgeStep;
    strips.push(left.concat(between(u).reverse()), right.concat(between(1 - u).reverse()));
  }
  return { area: surface.middle, strips };
}

/** lanemode: 채움이 양쪽 차선까지 닿는다. 차선을 하나라도 놓치면 laneless 모양으로 돌아간다 */
function lanemodeStrips(ui, scene, surface, t) {
  const seen = (index) => num(ui.frame.laneLineProbs?.[index]) >= ui.tokens('lane-line').minProbability;
  if (!seen(1) || !seen(2)) return null;
  const inset = (index, shift) => projectLine(
    scene.projection,
    (scene.lanes[index] || []).filter((p) => +p[0] >= 0 && +p[0] <= surface.maxDistance).map((p) => [+p[0], +p[1] + shift, +p[2]]),
    surface.maxDistance,
  );
  const left = inset(1, t.laneInset);
  const right = inset(2, -t.laneInset);
  if (left.length < 2 || right.length < 2) return null;
  const strips = [];
  for (let i = 1; i <= t.edgeSteps; i++) {
    strips.push(left.concat(inset(1, t.laneInset + i * t.laneStep).reverse()), right.concat(inset(2, -t.laneInset - i * t.laneStep).reverse()));
  }
  return { area: left.concat(right.slice().reverse()), strips };
}

/** 켜지면 빛 한 덩어리가 내 차에서 앞으로 나아가고, 꺼지면 앞에서 돌아온다 */
function drawSweep(ui, surface, state, t) {
  const { top, bottom, middle } = surface;
  if (state.p === null || bottom - top <= 20) return;
  const u = state.on ? easeOut(state.p) : 1 - easeOut(state.p);
  const y = bottom + (top - bottom) * u;
  const reach = (y - top) * t.sweepReach + t.sweepPad;
  const strength = t.sweepAlpha * Math.sin(Math.PI * Math.min(1, state.p * 0.92 + 0.08));
  const stops = Array.from({ length: 9 }, (_, i) => [i / 8, alpha(state.on ? t.sweep : t.sweepOff, strength * Math.pow(Math.sin((Math.PI * i) / 8), 2))]);
  fillPolygon(ui.ctx, middle, linearFade(ui.ctx, 0, y + reach, 0, y - reach, stops));
}

export function drawPath(ui, scene) {
  const { ctx, frame } = ui;
  const t = ui.tokens('path');
  const surface = pathSurface(ui, scene);
  if (!surface) return;
  const { top, bottom } = surface;
  const overriding = driveState(frame) === 'override';
  const color = overriding ? t.override : mixColor(t.off, t.on, scene.pathPhase.k);
  const fill = DISTANCE.map((d) => (overriding ? t[`fillHold${d}`] : mix(t[`fillOff${d}`], t[`fillOn${d}`], scene.pathPhase.k)));
  const paint = (polygon, scale) => {
    if (polygon.length < 4) return;
    fillPolygon(ctx, polygon, linearFade(ctx, 0, bottom, 0, top, [0, 0.55, 1].map((at, i) => [at, alpha(color, fill[i] * scale)])));
  };

  const lanes = scene.laneMode ? lanemodeStrips(ui, scene, surface, t) : null;
  const { area, strips } = lanes || lanelessStrips(surface, t);
  paint(area, 1);
  for (const strip of strips) paint(strip, t.edgeAlpha);
  drawSweep(ui, surface, scene.pathPhase, t);
  if (lanes) return; // lanemode 에서는 차선이 가장자리 선을 대신한다

  const rail = frame.brakeLights ? t.brake : color;
  const strength = isDriving(frame) ? 1 : t.railOff;
  const ink = linearFade(ctx, 0, bottom, 0, top, [[0, alpha(rail, strength)], [0.75, alpha(rail, strength * t.railMid)], [1, alpha(rail, t.railFar)]]);
  for (const side of [surface.left, surface.right]) strokeLine(ctx, side, ink, t.rail);
}
