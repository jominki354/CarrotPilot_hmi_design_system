import { alpha, mixColor } from '../core/color.js';
import { aside, projectLine, smoothLine, withinReach } from '../core/geometry.js';
import { easeOut } from '../core/motion.js';
import { clamp, mix, num } from '../core/number.js';
import { fillPolygon, linearFade } from '../core/shape.js';
import { isDriving } from '../core/state.js';
import { pathSurface } from './path-surface.js';
import { tintAt } from './path-tint.js';

export const pathMeta = {
  id: 'path', name: '경로', group: 'road', devices: ['c3', 'c4'], tokens: ['path'],
  summary: '차가 갈 길. 당근이 운전하면 당근색으로 물들고, 곧 속도를 줄이면 먼 곳부터 붉어집니다. 꺼져도 길 모양은 남습니다.',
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
  const line = (index) => smoothLine(withinReach(scene.lanes[index] || [], surface.maxDistance));
  const inset = (index, shift) => projectLine(scene.projection, aside(line(index), shift), Infinity);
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

/** 가장자리 선. 멀수록 가늘어지고 먼 끝에서 사라진다. 굵기가 같으면 먼 끝에서 두 선이 붙어 뭉툭하다. color 와 strength 는 화면 높이마다의 색과 진하기 */
function drawRail(ctx, side, gaps, color, strength, t) {
  const length = (p, q) => Math.hypot(q.x - p.x, q.y - p.y);
  const spots = side.map((p, i) => ({ ...p, half: Math.min(t.rail, Math.max(t.railMin, gaps[i] * t.railSlope)) / 2, rest: 0 }));
  for (let i = spots.length - 2; i >= 0; i--) spots[i].rest = spots[i + 1].rest + length(spots[i], spots[i + 1]);
  const vanish = Math.min(t.railVanish, spots[0].rest);
  if (vanish < 1) return;
  // 사라지기 시작하는 자리에 줄을 하나 넣는다
  let cut = spots.findIndex((s) => s.rest <= vanish);
  if (cut > 0 && spots[cut].rest < vanish) {
    const [a, b] = [spots[cut - 1], spots[cut]];
    const k = (a.rest - vanish) / (a.rest - b.rest);
    spots.splice(cut, 0, Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key], k)])));
  }
  const edges = spots.map((p, i) => {
    const [a, b] = [spots[Math.max(0, i - 1)], spots[Math.min(spots.length - 1, i + 1)]];
    const l = length(a, b) || 1;
    const [nx, ny] = [(-(b.y - a.y) / l) * p.half, ((b.x - a.x) / l) * p.half];
    return [{ x: p.x + nx, y: p.y + ny }, { x: p.x - nx, y: p.y - ny }];
  });
  // 색이 화면 높이를 따르는 몸통과 선을 따라 사라지는 끝을 이어 붙인다
  const strip = (from, to) => [...edges.slice(from, to).map((e) => e[0]), ...edges.slice(from, to).map((e) => e[1]).reverse()];
  const [near, start, end] = [spots[0], spots[cut], spots.at(-1)];
  const ink = (y) => alpha(color(y), strength(y));
  if (cut > 0) fillPolygon(ctx, strip(0, cut + 1), linearFade(ctx, 0, near.y, 0, start.y, Array.from({ length: 13 }, (_, i) => [i / 12, ink(mix(near.y, start.y, i / 12))])));
  fillPolygon(ctx, strip(cut, spots.length), linearFade(ctx, start.x, start.y, end.x, end.y, [0, 0.5, 1].map((u) => [u, alpha(color(mix(start.y, end.y, u)), strength(mix(start.y, end.y, u)) * (1 - u))])));
}

export function drawPath(ui, scene) {
  const { ctx, frame } = ui;
  const t = ui.tokens('path');
  const surface = pathSurface(ui, scene);
  if (!surface) return;
  const { top, bottom } = surface;
  const { tint, pathPhase } = scene;
  const levels = (name) => { const [near, mid, far] = DISTANCE.map((d) => t[`fill${name}${d}`]); return (u) => (u < 0.55 ? mix(near, mid, u / 0.55) : mix(mid, far, (u - 0.55) / 0.45)); };
  const [off, on] = [levels('Off'), levels('On')];
  const base = { color: mixColor(t.off, t.on, pathPhase.k), fill: (u) => mix(off(u), on(u), pathPhase.k) };
  const held = { color: t.override, fill: levels('Hold') };
  const ink = (u) => tintAt(tint, t, u, base, held);
  const steps = Array.from({ length: 21 }, (_, i) => [i / 20, ink(i / 20)]); // 0.55 에서 기울기가 바뀐다
  const paint = (polygon, scale) => {
    if (polygon.length < 4) return;
    fillPolygon(ctx, polygon, linearFade(ctx, 0, bottom, 0, top, steps.map(([u, { color, fill }]) => [u, alpha(color, fill * scale)])));
  };

  // 스스로 차선을 옮기는 동안에는 넘어가는 차선까지 채우지 않고 갈 길만 보인다
  const lanes = scene.laneMode && scene.leaving < 1 ? lanemodeStrips(ui, scene, surface, t) : null;
  const own = lanes ? scene.leaving : 1;
  for (const [shape, share] of [[lanes, 1 - own], [own > 0 && lanelessStrips(surface, t), own]]) {
    if (!shape) continue;
    paint(shape.area, share);
    for (const strip of shape.strips) paint(strip, t.edgeAlpha * share);
  }
  // 개입을 놓으면 켤 때와 같은 빛이 차오르는 색의 앞머리를 이끈다
  drawSweep(ui, surface, pathPhase.p === null && tint.rising && !ui.calm ? { on: true, p: tint.own } : pathPhase, t);
  if (own <= 0) return; // lanemode 에서는 차선이 가장자리 선을 대신한다

  const strength = (isDriving(frame) ? 1 : t.railOff) * own;
  const far = (y) => clamp((bottom - y) / Math.max(1, bottom - top), 0, 1);
  const rail = (y) => (frame.brakeLights ? t.brake : ink(far(y)).color);
  const at = (y) => {
    const u = far(y);
    return u < 0.75 ? strength * mix(1, t.railMid, u / 0.75) : mix(strength * t.railMid, t.railFar, (u - 0.75) / 0.25);
  };
  const gaps = surface.left.map((p, i) => Math.hypot(p.x - surface.right[i].x, p.y - surface.right[i].y));
  for (const side of [surface.left, surface.right]) drawRail(ctx, side, gaps, rail, at, t);
}
