/* 길에 붙여 그리는 것들이 함께 쓰는 자리·면·색 */
import { alpha, mixColor } from './color.js';
import { beside } from './geometry.js';
import { clamp } from './number.js';
import { fillPolygon } from './shape.js';
import { driveState } from './state.js';

/** 경로 반폭 m */
export const HALF = 0.89;
export const smooth = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };

/** 경로를 따라 x 미터 앞에서 길과 직각으로 side, 바닥에서 위로 height 미터인 점. 화면 밖이어도 돌려준다 */
export function at(ui, scene, x, side, height = 0) {
  const [ahead, right, down] = beside(scene.path, x, side);
  return scene.projection.mapToScreen(ahead, right, down + ui.tokens('path').lift - height, false);
}

/** 도로를 따라 이어지는 면 하나. 거리 xs 마다 두 변의 [옆, 높이]와 진하기를 받는다. 진하기는 앞뒤로 부드럽게 바뀐다 */
export function sheet(ui, scene, xs, low, high, ink, strength) {
  const { ctx } = ui;
  const [a, b, stops] = [[], [], []];
  for (const x of xs) {
    const p = at(ui, scene, x, ...low(x));
    const q = at(ui, scene, x, ...high(x));
    if (!p || !q) continue;
    a.push(p);
    b.push(q);
    stops.push([p.y, strength(x)]);
  }
  if (a.length < 3) return;
  const [y0, y1] = [stops[0][0], stops.at(-1)[0]];
  if (y0 - y1 < 2) return;
  const fill = ctx.createLinearGradient(0, y0, 0, y1);
  let last = 0;
  for (const [y, k] of stops) {
    last = clamp((y0 - y) / (y0 - y1), last, 1);
    fill.addColorStop(last, alpha(ink, clamp(k, 0, 1)));
  }
  fillPolygon(ctx, [...a, ...b.reverse()], fill);
}

/** 지금 길 색. 길이 당근색이면 길 위 표시도 당근색이고, 꺼져 있으면 함께 회색이 된다 */
export function pathInk(ui, scene) {
  const t = ui.tokens('path');
  if (ui.frame.brakeLights) return t.brake;
  return driveState(ui.frame) === 'override' ? t.override : mixColor(t.off, t.on, scene.pathPhase.k);
}

/** 화면 아래 글자 높이에서 길 한가운데가 화면 가운데를 벗어난 만큼. 잔떨림은 따라가지 않는다. 한 프레임에 한 번 셈해 기억에 둔다 */
export function roadShift(ui, scene) {
  const { memory, time } = ui;
  const want = shiftNow(ui, scene);
  const m = memory.roadShift;
  if (!m || time < m.time || time - m.time > 0.35) return (memory.roadShift = { value: want, time }).value;
  if (time > m.time) {
    const off = want - m.value;
    m.value += (off - clamp(off, -4, 4)) * 0.12;
    m.time = time;
  }
  return m.value;
}

function shiftNow(ui, scene) {
  const { width, height } = ui.screen;
  const center = height / 2;
  const y = center + (height - 130 - center) / scene.scale;
  const a = at(ui, scene, 3.4, 0);
  const b = at(ui, scene, 5, 0);
  if (!a || !b || Math.abs(a.y - b.y) < 1) return 0;
  return clamp((a.x + ((a.y - y) * (b.x - a.x)) / (a.y - b.y) - width / 2) * scene.scale, -80, 80);
}
