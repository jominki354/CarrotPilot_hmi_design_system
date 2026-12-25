/*
 * 모델이 본 앞길에서 커브와 끼어들기 값을 만든다. 기기에서는 ingest 의 derive/steady 가 같은 셈을 한다.
 * 기록에 모델의 앞쪽 값(frame.ahead, steady.js 참고)이 있을 때만 셈한다.
 *   curve  { travelled, lateral[] }  달린 거리(m)와, 그것을 내린 1 m 칸부터 앞으로 한 칸씩의 쏠림(m/s², 오른쪽 커브가 양수)
 *   cutIn  { side, distance } | null  들어오는 쪽(-1 왼쪽, 1 오른쪽)과 내 길에 들어올 자리까지의 거리(m)
 */
import { clamp, mix } from './number.js';
import { LONGEST } from './steady.js';

const CELLS = 80; // 앞으로 몇 m 까지 보나
const LEARN = 0.12; // 같은 자리를 다시 볼 때 새 값을 믿는 몫
const WAIT = { on: 0.1, off: 0.3 }; // 켜고 끄기 전에 이어져야 하는 시간(초)

/** 도로에 붙은 값이므로 '내 차 앞 몇 m' 를 '달린 거리' 로 바꿔 놓고 다듬는다 */
function curveAhead(past, { x, lat }, speed, dt) {
  const travelled = past ? past.travelled + Math.max(0, speed) * dt : 0;
  const base = Math.floor(travelled);
  const cells = new Map([...(past?.cells ?? [])].filter(([cell]) => cell >= base));
  if (x?.length > 1) {
    let i = 1;
    for (let cell = base; cell < base + CELLS && cell - travelled <= x.at(-1); cell++) {
      const d = cell - travelled;
      while (i < x.length - 1 && x[i] < d) i++;
      const seen = mix(lat[i - 1], lat[i], clamp((d - x[i - 1]) / Math.max(x[i] - x[i - 1], 0.01), 0, 1));
      cells.set(cell, cells.has(cell) ? mix(cells.get(cell), seen, LEARN) : seen);
    }
  }
  const lateral = cells.size ? Array.from({ length: CELLS }, (_, d) => cells.get(base + d) ?? 0) : [];
  return { travelled, cells, out: { travelled, lateral } };
}

/** 지금은 앞차가 아닌데 2초 뒤에는 앞차라고 볼 때. 앞차보다 확실히 가까운 차가 들어올 때도 */
function cutCandidate(frame) {
  const [now, soon] = frame.ahead.cars || [];
  if (!now || !soon || frame.vEgoMps < 4) return null;
  const [prob, distance, , aside, distanceStd] = soon;
  // 내가 차선을 옮기면 옆 차로의 차가 곧 앞차가 된다. 그 차가 끼어드는 것이 아니다
  if (frame.laneChanging || (frame.leftBlinker !== frame.rightBlinker && !!(aside < 0 ? frame.leftBlinker : frame.rightBlinker))) return null;
  const lead = frame.leadOne;
  const gap = lead && lead.status !== false ? lead.dRel - distance : Infinity;
  const near = distance < 45 && distanceStd < 16 && Math.abs(aside) > 0.5;
  const enters = (now[0] < 0.5 && prob > 0.5) || (gap > 3.5 && prob > 0.8);
  return near && enters ? { side: Math.sign(aside), distance } : null;
}

function cutInAhead(past, found, dt) {
  const m = past ?? { on: false, run: 0, last: null };
  const again = found && m.last?.side === found.side && (m.on || m.run > 0); // 지난번 끼어들기의 거리를 이어받지 않는다
  const last = found ? { ...found, distance: again ? mix(m.last.distance, found.distance, 0.06) : found.distance } : m.last;
  const run = !!found === m.on ? 0 : m.run + dt;
  const turned = run >= (m.on ? WAIT.off : WAIT.on) - 0.02; // 프레임 간격이 조금 짧아도 한 장 더 기다리지 않는다
  return { on: turned ? !m.on : m.on, run: turned ? 0 : run, last };
}

/** 커브와 끼어들기 값을 넣은 프레임. 원래 기록의 앞차를 봐야 하므로 calmFrame 보다 먼저 부른다 */
export function aheadFrame(memory, frame, time) {
  if (!frame.ahead) return frame;
  const m = memory.ahead;
  if (m && m.time === time) return { ...frame, ...m.out };
  const gap = m ? time - m.time : -1;
  const past = gap > 0 && gap <= LONGEST ? m : null;
  const dt = past ? gap : 0;
  const curve = curveAhead(past?.curve, frame.ahead, frame.ahead.motion?.v[0] ?? frame.vEgoMps, dt);
  const cut = cutInAhead(past?.cut, cutCandidate(frame), dt);
  const out = { curve: curve.out, cutIn: cut.on ? cut.last : null };
  memory.ahead = { time, curve, cut, out };
  return { ...frame, ...out };
}
