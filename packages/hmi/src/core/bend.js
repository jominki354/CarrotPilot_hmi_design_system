/*
 * 급커브에서 차선과 도로 끝의 굽음을 맞춘다.
 * 모델은 갈 길은 잘 맞히면서도 차선과 도로 끝은 실제보다 덜 굽게 볼 때가 있어, 멀리서 선이 방호벽 위로 올라간다.
 * 갈 길과 차가 실제로 도는 정도가 함께 "더 굽었다"고 할 때만 그쪽으로 옮긴다. 완만한 길에서는 아무것도 하지 않는다.
 * 기기에서는 ingest 의 derive/steady/bend 가 같은 셈을 한다.
 */
import { clamp } from './number.js';

const smooth = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };
const SPAN = [3, 20]; // 굽음을 재는 자리(m)
const SHORTEST = 14; // 이보다 짧은 선은 굽음을 재지 않는다(m)
const SHARP = [0.009, 0.018]; // 여기부터 고치고 여기서 다 고친다(1/m). 반지름 110 m 와 55 m
const TRUST = 0.6; // 차이를 믿는 몫
const MOST = 0.4; // 본래 굽음에서 바꿀 수 있는 한계
const CALM = 0.2; // 새 값을 믿는 몫
const START = 4; // 가까운 곳은 이미 맞는다(m)
const END = 16; // 먼 곳까지 더 굽히면 도리어 지나친다. 여기서 돌린 방향을 그대로 잇는다(m)
const TURNED = 1.4; // 앞으로 x 가 커지는 선이어야 한다. 80도

/** 토막마다 가운데까지 선을 따라 잰 거리와 향한 방향 */
function headings(line) {
  let along = 0;
  const out = [];
  for (let i = 1; i < line.length; i++) {
    const [dx, dy] = [line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]];
    const length = Math.hypot(dx, dy);
    if (length > 0.02) out.push([along + length / 2, Math.atan2(dy, dx)]);
    along += length;
  }
  return { out, along };
}

/** 1 m 가는 동안 도는 정도(1/m). 오른쪽으로 굽으면 양수 */
export function curvature(line) {
  if (!(line?.length > 3)) return null;
  const { out, along } = headings(line);
  if (along < SHORTEST || out.length < 3) return null;
  const read = (s) => {
    const i = clamp(out.findIndex(([at]) => at >= s), 1, out.length - 1);
    const [[a, from], [b, to]] = [out[i - 1], out[i]];
    return from + (to - from) * clamp((s - a) / (b - a), 0, 1);
  };
  const to = Math.min(SPAN[1], along - 1);
  return (read(to) - read(SPAN[0])) / (to - SPAN[0]);
}

/** 차선에 더할 굽음(1/m) */
function wanted(path, lanes, motion) {
  const [plan, left, right] = [path, lanes?.[1], lanes?.[2]].map(curvature);
  if (plan === null || left === null || right === null || !(motion.v[0] > 4)) return 0;
  const sign = Math.sign(plan);
  const lane = ((left + right) / 2) * sign;
  if (!(lane > 0)) return 0;
  const turning = (motion.w[2] / motion.v[0]) * sign;
  const more = Math.max(0, Math.min(Math.abs(plan), turning) - lane);
  return sign * Math.min(TRUST * more * smooth((Math.abs(plan) - SHARP[0]) / (SHARP[1] - SHARP[0])), MOST * lane);
}

/** past 는 앞 모델에서 더한 굽음. 이어지지 않는 장면이면 null */
export function followBend(past, path, lanes, motion) {
  const want = wanted(path, lanes, motion);
  return past === null || past === undefined ? want : past + (want - past) * CALM;
}

/** 선을 더 굽힌 것. 토막의 길이는 그대로 두고 방향만 돌린다 */
export function bent(line, extra) {
  if (Math.abs(extra) < 1e-5 || !(line?.length > 1)) return line;
  let along = 0;
  let [x, y] = line[0];
  return line.map((p, i) => {
    if (!i) return p;
    const [dx, dy] = [p[0] - line[i - 1][0], p[1] - line[i - 1][1]];
    const length = Math.hypot(dx, dy);
    const heading = Math.atan2(dy, dx);
    const turned = heading + extra * (clamp(along + length / 2, START, END) - START);
    const to = clamp(turned, Math.min(heading, -TURNED), Math.max(heading, TURNED));
    along += length;
    x += Math.cos(to) * length;
    y += Math.sin(to) * length;
    return [x, y, p[2]];
  });
}
