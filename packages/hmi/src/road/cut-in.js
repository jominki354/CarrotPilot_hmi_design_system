import { mixColor } from '../core/color.js';
import { pointAt } from '../core/geometry.js';
import { presence, stay } from '../core/motion.js';
import { clamp, mix, num } from '../core/number.js';
import { HALF, sheet, smooth } from '../core/road-paint.js';

export const cutInMeta = {
  id: 'cut-in', name: '끼어들기', group: 'road', devices: ['c3', 'c4'], tokens: ['cut-in'],
  summary: '들어올 차의 길이 옆 차로에서 노랗게 자라나 내 길에 합쳐집니다. 어느 쪽에서 어디쯤 들어오는지만 알립니다.',
};

const START = 3.5; // m
const POINTS = 56;

/** 들어올 차의 길이 내 길과 똑같은 모양으로 옆 차로에서 흘러와 합쳐진다. 켜지는 때, 쪽, 합쳐지는 거리는 모델 값이다 */
export function drawCutIn(ui, scene) {
  const { ctx, frame, memory, time } = ui;
  const state = stay(ui, 'cutIn', frame.cutIn);
  if (!state) { memory.cutInOn = false; return; }
  if (state.on && !memory.cutInOn) memory.cutInAt = state.k >= 1 ? time - 60 : time; // 처음부터 있었으면 이미 다 자라 있다
  memory.cutInOn = state.on;
  if (scene.path.length < 2) return;
  const t = ui.tokens('cut-in');
  const { side, distance } = state.data;
  const lane = scene.lanes[side < 0 ? 1 : 2];
  const line = lane?.length > 1 ? Math.abs(pointAt(lane, distance).y - pointAt(scene.path, distance).y) : 1.75;
  const from = side * clamp(line, 1.4, 2.1) * 1.8; // 옆 차로 안쪽
  const age = Math.max(0, time - (memory.cutInAt ?? time)) + 0.05;
  // 빠를수록, 멀수록 길고 완만하게 합쳐진다. 가까우면 휘는 앞부분이 내 뒤로 가서 화면에는 완만한 끝만 보인다
  const meet = Math.max(distance, 15);
  const end = meet + 1;
  const bend = clamp(Math.max(num(frame.vEgoMps) * 1.7, distance * 0.95), 20, 46);
  const reach = mix(START + 4, end, smooth((age * 1000) / t.grow)); // 옆에서 앞으로 자라난다
  const off = (x) => {
    const u = clamp((x - meet + bend) / bend, 0, 1);
    return from * (1 - u * u * u * (u * (6 * u - 15) + 10));
  };
  const xs = Array.from({ length: POINTS }, (_, i) => START + (reach - START) * (i / (POINTS - 1)) ** 1.35);
  const wide = (x) => HALF * mix(0.86, 1, smooth((x - START) / (meet - START)));
  const show = (x) => smooth((x - START) / ((meet - START) * 0.5)) * smooth((reach - x) / ((end - START) * 0.34));
  const front = START + ((((age * 1000) / t.flow) % 1) * 1.4 - 0.1) * (end - START);
  const wave = (x) => {
    const d = (x - front) / (end - START);
    return Math.exp(-((d / (d > 0 ? 0.06 : 0.22)) ** 2));
  };
  const shine = mixColor(t.color, t.light, t.lightMix);
  const band = (a, b, ink, k) => sheet(ui, scene, xs, (x) => [off(x) + a * wide(x)], (x) => [off(x) + b * wide(x)], ink, k);
  ctx.save();
  ctx.globalAlpha *= presence(state);
  band(-1, 1, t.color, (x) => t.alpha * show(x));
  for (const w of [0.7, 0.4]) { // 내 길처럼 가장자리가 진하다
    band(-1, -w, t.color, (x) => t.edgeAlpha * show(x));
    band(w, 1, t.color, (x) => t.edgeAlpha * show(x));
  }
  if (!ui.calm) band(-1, 1, shine, (x) => t.flowAlpha * wave(x) * show(x));
  for (const s of [-1, 1]) band(s - t.railHalf, s + t.railHalf, shine, (x) => t.railAlpha * show(x));
  ctx.restore();
}
