/* 도로 위 선: 앞으로 x 미터, 오른쪽 y 미터, 아래 z 미터 점들의 목록 */
import { clamp, mix } from './number.js';

const BULGE = 0.1; // 곧은 선에서 벗어날 수 있는 한계. 점 사이 거리의 배수

/** i 번째 점에서 선이 기운 정도. 앞뒤 두 토막의 기울기를 가까운 쪽에 무게를 두고 섞는다 */
function slopeAt(line, i, axis) {
  const step = (k) => {
    const [a, b] = [line[k], line[k + 1]];
    const run = a && b ? +b[0] - +a[0] : 0;
    return run > 0 ? { run, slope: ((+b[axis] || 0) - (+a[axis] || 0)) / run } : null;
  };
  const [before, after] = [step(i - 1), step(i)];
  if (!before || !after) return (before || after)?.slope ?? 0;
  return (after.run * before.slope + before.run * after.slope) / (before.run + after.run);
}

/** i 번째와 다음 점 사이. 모델의 점은 멀수록 성겨서, 곧게 이으면 큰 커브에서 선이 꺾여 보인다 */
export function between(line, i, t, axis) {
  const [a, b] = [line[i], line[i + 1]];
  const [from, to, run] = [+a[axis] || 0, +b[axis] || 0, +b[0] - +a[0]];
  const chord = (to - from) / run;
  if (!(t > 0 && t < 1)) return from + (to - from) * t;
  const bulge = t * (1 - t) * run * ((1 - t) * (slopeAt(line, i, axis) - chord) - t * (slopeAt(line, i + 1, axis) - chord));
  return from + (to - from) * t + clamp(bulge, -BULGE * run, BULGE * run);
}

/** 선 위에서 distance 미터 앞의 좌우·높이. 점들을 부드럽게 잇는다 */
export function pointAt(line, distance) {
  if (!Array.isArray(line) || !line.length) return { y: 0, z: 0 };
  const first = line[0];
  const last = line[line.length - 1];
  if (distance <= +first[0]) return { y: +first[1] || 0, z: +first[2] || 0 };
  for (let i = 0; i < line.length - 1; i++) {
    const [from, to] = [+line[i][0], +line[i + 1][0]];
    if (distance > to || to <= from) continue;
    const t = (distance - from) / (to - from);
    return { y: between(line, i, t, 1), z: between(line, i, t, 2) };
  }
  return { y: +last[1] || 0, z: +last[2] || 0 };
}

const MOST = 39; // 기기에서 선 하나가 담는 점 40개에서 끝점 하나를 남긴 것
const parts = (x) => (x >= 9 && x < 32 ? 3 : x >= 6 && x < 9 ? 2 : 1);

/** 화면에서 꺾임이 보이는 거리에 점을 더 넣은 선 */
export function smoothLine(line) {
  let room = MOST - line.length;
  return line.flatMap((p, i) => {
    const next = line[i + 1];
    if (!next || !(+next[0] > +p[0])) return [p];
    const more = clamp(parts(+p[0]) - 1, 0, Math.max(0, room));
    room -= more;
    const added = Array.from({ length: more }, (_, k) => {
      const t = (k + 1) / (more + 1);
      return [+p[0] + (+next[0] - +p[0]) * t, between(line, i, t, 1), between(line, i, t, 2)];
    });
    return [p, ...added];
  });
}

/** 선에서 직각으로 by 미터 떨어진 선. 굽은 길에서도 폭이 고르다 */
export function aside(line, by) {
  return line.map((p, i) => {
    const [a, b] = [line[i - 1] || p, line[i + 1] || p];
    const [dx, dy] = [+b[0] - +a[0], +b[1] - +a[1]];
    const length = Math.hypot(dx, dy);
    if (!(length > 0.05)) return [+p[0], +p[1] + by, +p[2]]; // 멈춰 있으면 점들이 한자리에 모인다
    return [+p[0] - (dy / length) * by, +p[1] + (dx / length) * by, +p[2]];
  });
}

/** 선을 따라 폭이 고른 띠. from 과 to 는 선에서 직각으로 잰 자리 m */
export function stripe(projection, line, from, to) {
  const seen = ([x, y, z]) => projection.mapToScreen(x, y, z);
  const right = aside(line, to);
  const rows = aside(line, from).map((p, i) => [seen(p), seen(right[i])]).filter(([a, b]) => a && b);
  return [...rows.map((row) => row[0]), ...rows.reverse().map((row) => row[1])];
}

export const farEnd = (line) => +line[line.length - 1][0];

/** 선 위 distance 미터 앞에서 직각으로 by 미터 떨어진 점 [앞, 오른쪽, 아래] */
export function beside(line, distance, by) {
  const p = pointAt(line, distance);
  if (!by || line.length < 2) return [distance, p.y + by, p.z];
  const [from, to] = [Math.max(distance - 0.5, +line[0][0]), Math.min(distance + 0.5, farEnd(line))];
  if (!(to > from)) return [distance, p.y + by, p.z];
  const [dx, dy] = [to - from, pointAt(line, to).y - pointAt(line, from).y];
  const length = Math.hypot(dx, dy);
  return [distance - (dy / length) * by, p.y + (dx / length) * by, p.z];
}

/** 내 차에서 곧게 잰 거리가 reach 를 넘기 전까지의 선. 되돌아 굽은 길도 끊기지 않는다 */
export function withinReach(line, reach) {
  const out = [];
  for (const p of line) {
    if (!out.length && +p[0] < 0) continue;
    const far = Math.hypot(+p[0], +p[1]);
    if (far > reach) {
      const last = out.at(-1);
      if (!last) return out;
      const near = Math.hypot(+last[0], +last[1]);
      const t = clamp((reach - near) / (far - near), 0, 1);
      if (t > 0.01) out.push([0, 1, 2].map((axis) => mix(+last[axis], +p[axis], t)));
      return out;
    }
    out.push(p);
  }
  return out;
}

/** 짧은 선을 가던 쪽으로 by 미터 더 이은 것. 멈춰 있으면 점들이 한자리에 모여 방향이 없으므로 곧게 잇는다 */
export function extended(line, by) {
  if (!(by > 0) || !line.length) return line;
  const last = line.at(-1);
  const before = line.findLast((p) => Math.hypot(+last[0] - +p[0], +last[1] - +p[1]) > 0.3);
  const heading = before ? Math.atan2(+last[1] - +before[1], +last[0] - +before[0]) * clamp((Math.hypot(+last[0], +last[1]) - 1) / 3, 0, 1) : 0;
  return [...line, [+last[0] + Math.cos(heading) * by, +last[1] + Math.sin(heading) * by, +last[2]]];
}

export function lastIndexWithin(line, maxDistance) {
  let index = 0;
  for (let i = 0; i < line.length; i++) {
    if (+line[i][0] <= maxDistance) index = i;
    else break;
  }
  return index;
}

export function projectLine(projection, line, maxDistance, lift = 0) {
  const out = [];
  for (const point of line) {
    const x = +point[0];
    const y = +point[1];
    const z = +point[2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || x > maxDistance) break;
    if (x < 0) continue;
    const at = projection.mapToScreen(x, y, (Number.isFinite(z) ? z : 0) + lift);
    if (at) out.push(at);
  }
  return out;
}

/** 점선 조각. offset 미터에서 첫 칠을 시작해 dash 칠하고 gap 비운다. 길이는 선을 따라 잰다 */
export function dashSegments(line, { offset, dash, gap }) {
  const along = [+line[0][0]];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(+line[i][0] - +line[i - 1][0], +line[i][1] - +line[i - 1][1]));
  const [start, end] = [along[0], along[along.length - 1]];
  const at = (s) => {
    const i = clamp(along.findIndex((v) => v >= s), 1, line.length - 1);
    const t = (s - along[i - 1]) / (along[i] - along[i - 1] || 1);
    return [0, 1, 2].map((axis) => +line[i - 1][axis] + (+line[i][axis] - +line[i - 1][axis]) * t);
  };
  const out = [];
  for (let cursor = offset; cursor < end; cursor += dash + gap) {
    const [a, b] = [Math.max(cursor, start), Math.min(cursor + dash, end)];
    if (b > a) out.push([at(a), ...line.filter((_, i) => along[i] > a && along[i] < b), at(b)]);
  }
  return out;
}

export function verticalRange(points) {
  let top = Infinity;
  let bottom = -Infinity;
  for (const p of points) {
    if (p.y < top) top = p.y;
    if (p.y > bottom) bottom = p.y;
  }
  return { top, bottom };
}
