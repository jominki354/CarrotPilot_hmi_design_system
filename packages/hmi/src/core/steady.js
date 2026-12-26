/*
 * 도로 위 선과 앞차의 잔떨림을 줄인다.
 * 모델은 초당 20번 선을 새로 그려 주는데 매번 조금씩 다르다. 앞 프레임의 선을 '내 차가 움직이고 기운 만큼' 옮겨 놓고 새 선과
 * 섞으면, 도로에 붙은 채로 떨림만 줄고 뒤늦게 따라가지 않는다. 진짜로 달라졌을 때(차선 변경, 회전)는 스스로 빨리 따라간다.
 * 기기에서는 ingest 의 derive/steady 가 같은 셈을 한다. 화면은 결과(laneShow·edgeShow·leadOne)만 그린다.
 *
 * 기록에 모델의 앞쪽 값이 있으면 frame.ahead 로 받는다. 없으면 차 속도와 곡률로 대신한다.
 *   motion { v, w }  앞 프레임에서 여기까지의 속도(m/s)와 구르기·숙이기·돌기(rad/s)
 *   x, lat           6.5초 앞까지의 거리(m)와 거기서 몸이 쏠리는 세기(m/s², 오른쪽 커브가 양수)
 *   cars             지금과 2초 뒤의 앞차 [확률, 거리, 오른쪽 자리, 길에서 벗어난 양, 거리 오차]
 * 보정이 잰 카메라 높이(m)가 있으면 frame.cameraHeight 로 받는다. 차선을 보기 전에 길을 바닥에 놓는 데 쓴다.
 */
import { bent, followBend } from './bend.js';
import { onFloor } from './floor.js';
import { aside, between } from './geometry.js';
import { clamp, mix } from './number.js';

/** 이보다 오래 끊기면 처음부터 다시 본다(초) */
export const LONGEST = 0.3;
export const smooth = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };

const CALM = 0.28; // 새 선을 믿는 몫. 낮을수록 잔잔하다
const REAL = [0.12, 0.5]; // 한쪽으로 이만큼(m) 계속 벗어나면 떨림이 아니라 진짜 변화로 본다
const HOLD = 0.4; // 놓친 앞차를 이어 두는 시간(초)
const PAINT = 0.09; // 모델의 차선은 칠한 선의 안쪽 가장자리다. 가운데까지의 거리(m)
const NOSE = 1.5; // 앞차까지의 거리는 앞범퍼부터, 길은 카메라부터 잰다

/** 선을 앞에서 뒤로 한 번만 훑으며 읽는다. x 는 커지는 순서로만 묻는다. 끝에서는 마지막 기울기로 잇는다 */
function sampler(line) {
  let i = 0;
  return (x) => {
    while (i < line.length - 2 && line[i + 1][0] < x) i++;
    const run = line[i + 1][0] - line[i][0];
    const u = run > 0 ? (x - line[i][0]) / run : 0;
    return [between(line, i, u, 1), between(line, i, u, 2)];
  };
}

/** 앞 장면의 점을 지금 장면의 차 기준으로 옮기는 함수. 삼각함수는 프레임에 한 번만 셈한다 */
function mover({ v, w, dt }) {
  const [r, p, y] = w.map((q) => q * dt);
  const [mx, my, mz] = v.map((q) => q * dt);
  const [sx, cx, sy, cy, sz, cz] = [Math.sin(r), Math.cos(r), Math.sin(p), Math.cos(p), Math.sin(y), Math.cos(y)];
  const t = [
    [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx],
    [sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx],
    [-sy, cy * sx, cy * cx],
  ];
  return (line) => line.map(([a, b, c]) => {
    const [x, q, z] = [a - mx, b - my, c - mz];
    return [0, 1, 2].map((i) => t[0][i] * x + t[1][i] * q + t[2][i] * z);
  });
}

/** 앞 장면의 선을 옮긴 것. 이어 볼 만큼 남지 않았으면 null */
function carried(past, step) {
  if (!(past?.line?.length > 2)) return null;
  const moved = step.move(past.line);
  return moved.at(-1)[0] > 5 ? moved : null;
}

/** 굽어서 화면 옆으로 벗어난 정도. 1 이면 보이지 않는 자리다. 크게 굽은 길의 먼 점은 모델도 어림한 것이라 이어 보지 않는다 */
const unseen = (line, i) => smooth((Math.abs(line[i][1] - line[0][1]) / Math.max(line[i][0], 1) - 0.45) / 0.15);

/** 먼 곳만 휘는 회전도 놓치지 않게 새 선을 더 믿는 몫. 선에서 직각으로 잰 차이로 본다 */
const bending = (line, i, gap) => smooth(((Math.abs(gap) * upright(line, i)) / Math.max(1, line[i][0] * 0.05) - 0.4) / 0.8);

/** i 번째 점에서 옆으로 잰 거리를 직각으로 잰 거리로 바꾸는 배수 */
function upright(line, i) {
  const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  return dx > 0 ? dx / Math.hypot(dx, dy) : 1;
}

/** 새 선이 옮긴 선보다 평균 얼마나 오른쪽에 있나. 선에서 직각으로 잰다. 옆으로 재면 크게 굽은 곳의 작은 차이가 부풀려진다 */
function meanGap(line, guess, from, to) {
  let sum = 0;
  let count = 0;
  line.forEach(([x, y], i) => { if (x > from && x < to && unseen(line, i) < 1) { sum += (y - guess[i][0]) * upright(line, i); count++; } });
  return sum / Math.max(count, 1);
}

/** 길과 차선. plan 이면 갈 길이라 튀어도 미끄러지듯 옮겨 간다 */
function steadyLine(past, line, step, plan) {
  const fresh = { line, drift: 0 };
  const moved = step && line?.length > 2 && carried(past, step);
  if (!moved) return fresh;
  const before = sampler(moved);
  const guess = line.map(([x]) => before(x));
  const off = meanGap(line, guess, 3, 20);
  if (!plan && Math.abs(off) > 1.4) return fresh; // 다른 차선으로 바뀐 것이다. 섞으면 미끄러져 보인다
  const drift = past.drift * 0.7 + off * 0.3;
  const most = plan ? 0.38 : 0.75;
  const gain = CALM + (most - CALM) * smooth((Math.abs(drift) - REAL[0]) / (REAL[1] - REAL[0]));
  const reach = moved.at(-1)[0];
  return {
    drift,
    line: line.map(([x, y, z], i) => {
      const [gy, gz] = guess[i];
      const k = Math.max(gain, x > reach ? 0.6 : 0, most * bending(line, i, y - gy), unseen(line, i));
      return [x, gy + (y - gy) * k, gz + (z - gz) * Math.max(CALM, k * 0.6)];
    }),
  };
}

/**
 * 도로 끝. 모델이 연석과 가드레일 사이를 오가며 0.5 m 넘게 튀는 일이 많아 차선보다 훨씬 천천히 믿고, 튄 값은 따라가지 않는다.
 * 0.4초 동안 한자리에 머물면 진짜 바뀐 것이라 흐려졌다가 새 자리에서 나타난다
 */
function steadyEdge(past, line, std, step) {
  const usable = line?.length > 2;
  const from = (show, doubt = std) => ({ line, std: doubt, show, away: 0, lost: 0, other: 0 });
  if (!usable || !step || !past) return from(usable ? 1 : 0);
  const moved = carried(past, step);
  if (!moved) return from(0);
  const { dt } = step;
  const reach = Math.min(moved.at(-1)[0], line.at(-1)[0]) - 0.01;
  // 앞 장면에 없던 먼 끝은 새 선의 모양을 쓰고, 이어지는 자리의 차이만 물려받는다
  const [e0, e1] = [sampler(moved)(reach), sampler(line)(reach)];
  const before = sampler(moved);
  const guess = line.map(([x, y, z]) => (x <= reach ? before(x) : [y + e0[0] - e1[0], z + e0[1] - e1[1]]));
  const doubt = past.std + (std - past.std) * 0.04;
  const off = meanGap(line, guess, 4, 25);
  // 새 자리에 머문 시간. 그 자리도 흔들리면 다시 센다
  const far = Math.abs(off) > 0.45;
  const same = far && Math.abs(off - past.other) < 0.35;
  const away = same ? past.away + dt : 0;
  const lost = far ? past.lost + dt : Math.max(0, past.lost - dt);
  const other = !far ? 0 : same ? past.other + (off - past.other) * 0.2 : off;
  const leaving = away > 0.4 || lost > 1 || Math.abs(off) > 3; // 한자리에 머물지 않아도 오래 어긋나 있으면 놓는다
  const show = clamp(past.show + (leaving ? -dt : dt) / 0.25, 0, 1);
  if (leaving && show <= 0) return from(0, doubt);
  const gain = far ? 0.03 : clamp(0.16 * (0.6 / Math.max(doubt, 0.2)), 0.06, 0.25);
  return {
    std: doubt, show, away, lost, other,
    line: line.map(([x, y, z], i) => {
      const [gy, gz] = guess[i];
      const most = (0.25 + Math.max(x, 0) * 0.02) / upright(line, i); // 한 번에 믿는 차이
      const k = Math.max(far ? 0 : 0.75 * bending(line, i, y - gy), unseen(line, i));
      return [x, gy + mix(clamp(y - gy, -most, most) * gain, y - gy, k), gz + clamp(z - gz, -0.3, 0.3) * CALM];
    }),
  };
}

/** 옆 차선이 보였다 안 보였다 할 때 깜박이지 않게: 확실해지면 켜고, 많이 흐려져야 끄고, 0.35초에 걸쳐 바뀐다 */
function steadyLane(past, probability, step) {
  if (!past || !step) return { p: probability, on: probability >= 0.25, k: probability >= 0.25 ? 1 : 0 };
  const p = past.p + (probability - past.p) * 0.2;
  const on = past.on ? p > 0.15 : p > 0.32;
  return { p, on, k: clamp(past.k + (on ? step.dt : -step.dt) / 0.35, 0, 1) };
}

/**
 * 앞차가 잠깐 끊겼다 돌아오면 0.4초까지는 상대속도로 이어 둔다. 새로 잡히는 것은 늦추지 않는다.
 * 옆 위치를 늘 0 으로 주는 SCC 레이더가 있어 커브에서 박스가 앞차를 벗어난다. 모델이 본 앞차가 같은 거리면 그 옆 위치를 쓰고,
 * 아니면 앞차가 길 위에 있다고 본다. 길에서 벗어난 양만 다듬는다
 */
function steadyLead(past, now, path, car, step, time) {
  const seen = now && now.status !== false && now.dRel > 0;
  let last = seen ? { ...now, status: true } : null;
  const at = seen ? time : past?.at;
  if (!seen && step && past?.last && time - at <= HOLD + 1e-6) {
    last = { ...past.last, dRel: past.last.dRel + (past.last.vRel || 0) * step.dt };
    if (!(last.dRel > 0)) last = null;
  }
  if (!last?.radar || last.yRel) return { last, at, aside: null, shown: last ?? now };
  const d = last.dRel + NOSE;
  const center = path?.length > 2 ? sampler(path)(clamp(d, path[0][0], path.at(-1)[0]))[0] : 0;
  const [prob = 0, x, y] = car || [];
  const same = prob > 0.5 && Math.abs(x - last.dRel) < Math.max(4, last.dRel * 0.25);
  const was = step ? past?.aside ?? null : null;
  const off = same ? clamp(y - center, -2.5, 2.5) : was ?? 0;
  const aside = was === null ? off : was + (off - was) * 0.15;
  return { last, at, aside, shown: { ...last, yRel: -(center + aside) } };
}

/** 칠한 선의 가운데로 옮긴 차선. 앞의 둘은 왼쪽, 뒤의 둘은 오른쪽 차선이다 */
const painted = (line, i) => (line?.length ? aside(line, i < 2 ? -PAINT : PAINT) : line);

/** 앞 프레임에서 여기까지의 움직임. 처음이거나 되감았거나 오래 끊겼으면 null */
function stepFrom(past, { v, w }, time) {
  const dt = past ? time - past.time : 0;
  if (!(dt > 0 && dt <= LONGEST)) return null;
  return { dt, move: mover({ v, w, dt }) };
}

/** 떨리는 것만 바꿔 넣은 프레임. 원래 프레임은 건드리지 않는다. memory 는 화면마다 하나이고 프레임을 차례로 넣는다 */
export function calmFrame(memory, frame, time) {
  const past = memory.calm;
  if (past && past.time === time) return { ...frame, ...past.out }; // 멈춘 화면을 다시 그릴 때
  const motion = frame.ahead?.motion || { v: [frame.vEgoMps, 0, 0], w: [0, 0, frame.vEgoMps * (frame.curvature || 0)] };
  const step = stepFrom(past, motion, time);
  const bend = followBend(step && past.bend, frame.path, frame.laneLines, motion);
  const path = steadyLine(past?.path, frame.path, step, true);
  const lines = (frame.laneLines || []).map((line, i) => steadyLine(past?.lines[i], painted(bent(line, bend), i), step, false));
  const edges = (frame.roadEdges || []).map((line, i) => steadyEdge(past?.edges[i], bent(line, bend), frame.roadEdgeStds?.[i] ?? 1, step));
  const lanes = (frame.laneLineProbs || []).map((p, i) => steadyLane(past?.lanes[i], p, step));
  // 놓친 차선은 바로 믿지 않고, 다시 보인 차선은 천천히 믿는다
  const seen = [1, 2].map((i) => Math.min(lanes[i]?.p ?? 0, frame.laneLineProbs?.[i] ?? 0));
  const floor = onFloor(past?.floor, path.line, [lines[1]?.line, lines[2]?.line], seen, step?.dt ?? 0, frame.cameraHeight);
  const lead = steadyLead(past?.lead, frame.leadOne, path.line, frame.ahead?.cars?.[0], step, time);
  const out = {
    path: floor.line,
    laneLines: lines.map((l) => l.line),
    laneLineProbs: lanes.map((l) => l.p),
    laneShow: lanes.map((l) => l.k),
    roadEdges: edges.map((e) => e.line),
    edgeShow: edges.map((e) => e.show * (1 - smooth((e.std - 1.5) / 0.9))), // 모델도 모르는 자리는 그리지 않는다
    leadOne: lead.shown,
  };
  memory.calm = { time, bend, path, floor, lines, edges, lanes, lead, out };
  return { ...frame, ...out };
}
