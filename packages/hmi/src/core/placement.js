import { clamp } from './number.js';

/** 이미 자리를 잡은 글자와 겹치지 않는 가장 가까운 자리를 찾는다. 세 번 옮겨도 없으면 그리지 않는다 */
export function claimSpot(taken, { x, y, w, h, gap, top, bottom, step = -1 }) {
  const free = (atY) => taken.every((r) => !(x < r.x + r.w + gap && x + w + gap > r.x && atY < r.y + r.h + gap && atY + h + gap > r.y));
  const spots = [y, ...[1, 2, 3].map((k) => clamp(y + (h + gap + 4) * step * k, top, bottom))];
  const at = spots.find(free);
  if (at === undefined) return null;
  taken.push({ x, y: at, w, h });
  return { x, y: at };
}
