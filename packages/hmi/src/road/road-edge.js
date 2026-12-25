import { alpha } from '../core/color.js';
import { aside, farEnd, projectLine, smoothLine } from '../core/geometry.js';
import { clamp, num } from '../core/number.js';
import { fillPolygon, linearFade, strokeLine } from '../core/shape.js';

export const roadEdgeMeta = {
  id: 'road-edge', name: '도로 경계', group: 'road', devices: ['c3', 'c4'], tokens: ['road-edge'],
  summary: '도로가 끝나는 자리에서 바깥으로 사라지는 결. 차선과 헷갈리지 않게 줄이 아니라 번짐으로 그립니다.',
};

/** 모델이 자신 없는 쪽은 옅게. 진하기는 천천히 따라가 깜박이지 않는다 */
function confidence(ui, side, deviation, t) {
  const { memory, time } = ui;
  const key = `edge:${side}`;
  const goal = clamp(t.confidenceBase - t.confidenceSlope * num(deviation, 1), t.confidenceMin, 1);
  const m = memory[key];
  const dt = m ? time - m.time : 9;
  const value = !m || dt < -0.02 || dt > 0.6 ? goal : m.value + (goal - m.value) * (1 - Math.exp(-Math.max(0, dt) / (t.settle / 1000)));
  memory[key] = { time, value };
  return value;
}

const ALONG = [[0, 1], [0.6, 0.94], [0.82, 0.66], [0.94, 0.24], [1, 0]];

function drawEdge(ui, projection, line, outward, strength, t) {
  const { ctx } = ui;
  const far = clamp(farEnd(line), 10, 95);
  const near = smoothLine(line.filter((p) => +p[0] >= 0 && +p[0] <= far));
  const offset = (meters) => projectLine(projection, aside(near, outward * meters), Infinity);
  const base = offset(0);
  if (base.length < 2) return;
  const y0 = base[0].y;
  const y1 = base[base.length - 1].y;
  const paint = (color, a) => linearFade(ctx, 0, y0, 0, y1, ALONG.map(([at, k]) => [at, alpha(color, a * k * strength)]));
  const band = (from, to, fill) => {
    const inner = offset(from);
    const outer = offset(to);
    if (inner.length > 1 && outer.length > 1) fillPolygon(ctx, inner.concat(outer.reverse()), fill);
  };
  for (let i = 1; i <= t.steps; i++) band(0, t.reach * Math.pow(i / t.steps, 1.5), paint(t.color, t.fadeAlpha));
  band(-0.05, 0.11, paint(t.under, t.underAlpha));
  band(-0.01, 0.07, paint(t.color, t.coreAlpha));
  strokeLine(ctx, offset(0.03), paint(t.color, t.rimAlpha), t.rim);
}

export function drawRoadEdge(ui, scene) {
  const t = ui.tokens('road-edge');
  scene.edges.forEach((line, side) => {
    if (!line || line.length < 2) return;
    const shown = ui.frame.edgeShow?.[side] ?? 1;
    if (shown > 0.01) drawEdge(ui, scene.projection, line, side ? 1 : -1, shown * confidence(ui, side, ui.frame.roadEdgeStds?.[side], t), t);
  });
}
