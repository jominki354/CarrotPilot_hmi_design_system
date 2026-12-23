/* 도로 위 선: 앞으로 x 미터, 오른쪽 y 미터, 아래 z 미터 점들의 목록 */

const lerpPoint = (a, b, t) => ({
  y: (+a[1] || 0) + ((+b[1] || 0) - (+a[1] || 0)) * t,
  z: (+a[2] || 0) + ((+b[2] || 0) - (+a[2] || 0)) * t,
});

/** 선 위에서 distance 미터 앞의 좌우·높이 */
export function pointAt(line, distance) {
  if (!Array.isArray(line) || !line.length) return { y: 0, z: 0 };
  const first = line[0];
  const last = line[line.length - 1];
  if (distance <= +first[0]) return { y: +first[1] || 0, z: +first[2] || 0 };
  if (distance >= +last[0]) return { y: +last[1] || 0, z: +last[2] || 0 };
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    if (distance >= +a[0] && distance <= +b[0] && +b[0] > +a[0]) return lerpPoint(a, b, (distance - +a[0]) / (+b[0] - +a[0]));
  }
  return { y: +last[1] || 0, z: +last[2] || 0 };
}

export const farEnd = (line) => +line[line.length - 1][0];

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

/** 점선 조각. offset 미터에서 첫 칠을 시작해 dash 칠하고 gap 비운다 */
export function dashSegments(line, maxDistance, { offset, dash, gap }) {
  const start = Math.max(0, +line[0][0]);
  const end = Math.min(maxDistance, farEnd(line));
  const at = (d) => { const p = pointAt(line, d); return [d, p.y, p.z]; };
  const out = [];
  for (let cursor = offset; cursor < end; cursor += dash + gap) {
    const a = Math.max(cursor, start);
    const b = Math.min(cursor + dash, end);
    if (b > a) out.push([at(a), ...line.filter((p) => +p[0] > a && +p[0] < b), at(b)]);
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
