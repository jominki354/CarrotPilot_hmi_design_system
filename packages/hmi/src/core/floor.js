/*
 * 갈 길을 차선이 놓인 바닥에 붙인다.
 * 갈 길의 높이는 '카메라가 지나갈 자리'라서 카메라 높이를 빼야 바닥이 되는데, 그 높이는 차와 거치 자리마다 다르고 언덕과
 * 요철에서도 차선 바닥과 어긋난다. 모델이 따로 본 차선의 높이를 쓰면 길과 차선이 늘 한 바닥에 놓인다.
 * 차선이 안 보이거나, 길이 차선을 벗어나거나, 차선 높이가 튀면 그동안 배운 카메라 높이로 길의 제 높낮이를 따른다.
 * 기기에서는 ingest 의 derive/steady/floor 가 같은 셈을 한다.
 */
import { between } from './geometry.js';
import { clamp, mix } from './number.js';

/** 화면이 갈 길 아래로 내려 그리는 양(m). path 토큰의 lift 와 같다 */
const CAMERA = 1.22;
const SURE = [0.3, 0.7]; // 차선 확률이 여기부터 높이를 믿고 여기서 다 믿는다
const BESIDE = [0.5, 4]; // 길이 차선 밖으로 이만큼(m) 벗어나면 덜 믿고, 더 벗어나면 믿지 않는다
const TURNED = [0.5, 1.2]; // 길이 옆으로 이만큼 꺾이면(기울기) 같은 거리의 차선이 다른 자리라 덜 믿는다
const ODD = [0.12, 0.27]; // 배운 높이와 이만큼(m) 다르면 덜 믿고, 더 다르면 튄 것으로 본다
const ODD_FAR = 0.004; // 멀수록 봐주는 양(1 m 마다 m)
const BROKEN = 3; // 카메라 높이가 이만큼(m) 다를 수는 없다
const NEAR = [3, 15]; // 카메라 높이를 배우는 자리(m)
const KNOWN = 0.3; // 차선을 이만큼 믿을 때 카메라 높이를 처음 안다
const DIM = 0.05; // 차선이 안 보여도 이만큼은 배운다
const LEARN = [0.1, 1, 8]; // 배운 시간(초): 처음, 끊긴 뒤, 가장 길게. 길수록 천천히 바꾼다
const FOLLOW = 0.5; // 새 높이를 믿는 몫. 차선이 보였다 안 보였다 할 때 튀지 않는다
const smooth = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };
const share = (value, [from, to]) => smooth((value - from) / (to - from));
/** 배운 높이와 비슷한 정도 0 ~ 1 */
const agreed = (gap, tall, x) => 1 - share(Math.abs(gap - tall) - ODD_FAR * Math.max(x, 0), ODD);

/** 앞으로 x 에서 선의 [좌우, 높이]. x 는 커지는 순서로만 묻는다. 끝을 넘으면 마지막 값이다 */
function reader(line) {
  let i = 0;
  return (x) => {
    while (i < line.length - 2 && line[i + 1][0] < x) i++;
    const run = line[i + 1][0] - line[i][0];
    const u = run > 0 ? clamp((x - line[i][0]) / run, 0, 1) : 0;
    return run > 0 ? [between(line, i, u, 1), between(line, i, u, 2)] : [line[i][1], line[i][2]];
  };
}

/** 길의 점마다 차선 바닥까지 옮길 높이 gap, 차선 사이에 있는 정도 inside, 높이를 믿는 몫 trust. tall 은 아직 모르면 null */
function gaps(path, left, right, sure, tall) {
  const [readLeft, readRight] = [reader(left), reader(right)];
  let most = -Infinity;
  return path.map(([x, y, z], i) => {
    most = Math.max(most, x); // 되돌아 굽은 길에서는 x 가 줄어든다
    const [[ly, lz], [ry, rz]] = [readLeft(most), readRight(most)];
    const width = ry - ly;
    const across = width > 1 ? clamp((y - ly) / width, 0, 1) : 0.5;
    // 한쪽이 안 보이거나 튀면 다른 쪽 높이를 쓴다
    const believe = (height) => (tall === null ? 1 : agreed(height - CAMERA - z, tall, x));
    const [l, r] = [(1 - across) * sure[0] * believe(lz), across * sure[1] * believe(rz)];
    const floor = l + r > 0.01 ? (lz * l + rz * r) / (l + r) : mix(lz, rz, across);
    const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
    const slope = Math.abs(b[1] - a[1]) / Math.max(b[0] - a[0], 0.01);
    const outside = Math.max(ly - y, y - ry, 0) + (most - x);
    const inside = (1 - share(outside, BESIDE)) * (1 - share(slope, TURNED));
    return { gap: floor - CAMERA - z, inside, trust: Math.max(...sure) * inside };
  });
}

/** 가까운 자리의 평균 높이와 믿는 몫 */
function nearby(path, found) {
  let [sum, weight, count] = [0, 0, 0];
  found.forEach(({ gap, inside, trust }, i) => {
    if (!(path[i][0] >= NEAR[0] && path[i][0] <= NEAR[1])) return;
    count++;
    if (!(Math.abs(gap) < BROKEN)) return;
    const w = Math.max(trust, DIM * inside);
    sum += gap * w;
    weight += w;
  });
  return weight > 0 ? { gap: sum / weight, trust: weight / count } : null;
}

/** 카메라 높이를 이어 배운다. age 가 0 이면 아직 차선을 또렷이 본 적이 없다 */
function learn(tall, age, near, seconds) {
  if (!near) return [tall, age];
  if (age === 0) return near.trust > KNOWN ? [near.gap, LEARN[0]] : [tall, 0];
  const learned = seconds * near.trust;
  const now = Math.min((seconds > 0 ? age : Math.min(age, LEARN[1])) + learned, LEARN[2]);
  return [tall + (near.gap - tall) * Math.min(1, learned / now), now];
}

/**
 * 바닥에 놓인 길 line 과, 다음에 past 로 넣을 값들.
 *   tall, age   카메라 높이(CAMERA 와의 차이 m)와 배운 시간(초)
 *   drops       길의 점마다 옮긴 높이(m)
 * seconds 는 앞 장면에서 흐른 시간이고, 이어지지 않으면 0 이다. height 는 보정이 잰 카메라 높이(m)로, 차선을 볼 때까지 쓴다
 */
export function onFloor(past, path, [left, right], probabilities, seconds, height = CAMERA) {
  let age = past?.age ?? 0;
  let tall = age > 0 ? past.tall : height - CAMERA;
  if (!(path?.length > 1 && left?.length > 2 && right?.length > 2)) {
    return { tall, age, drops: [], line: path?.map(([x, y, z]) => [x, y, z + tall]) };
  }
  const sure = probabilities.map((p) => share(p, SURE));
  const found = gaps(path, left, right, sure, age > 0 ? tall : null);
  [tall, age] = learn(tall, age, nearby(path, found), seconds);
  const drops = path.map(([x], i) => {
    const { gap, trust } = found[i];
    const now = mix(tall, gap, trust * agreed(gap, tall, x));
    return seconds > 0 && past?.drops.length > i ? mix(past.drops[i], now, FOLLOW) : now;
  });
  return { tall, age, drops, line: path.map(([x, y, z], i) => [x, y, z + drops[i]]) };
}
