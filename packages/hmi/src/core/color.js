const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** 색에 투명도를 준다 */
export function alpha(color, a) {
  const [r, g, b] = channels(color);
  return `rgba(${r},${g},${b},${a})`;
}

/** 두 색 사이. k = 0 이면 a, 1 이면 b */
export function mixColor(a, b, k) {
  const from = channels(a);
  const to = channels(b);
  return `#${from.map((v, i) => Math.round(v + (to[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

const LIFTED = [60, 200]; // 이 사이의 회색만 올린다. 표지판 숫자처럼 일부러 검은 색과 이미 밝은 글자는 그대로다

/** 흐린 회색을 밝은 글자 쪽으로 k 만큼 끌어올린다. 상태색은 그대로 둔다 */
export function lift(color, k) {
  const list = color[0] === '#' ? channels(color) : (/^rgb\(([^)]+)\)$/.exec(color)?.[1].split(',').map(Number) ?? null);
  if (!list) return color;
  const high = Math.max(...list);
  if (high - Math.min(...list) > 30 || high < LIFTED[0] || high >= LIFTED[1]) return color;
  const scale = 1 + ((LIFTED[1] - high) / high) * k;
  return `rgb(${list.map((v) => Math.round(v * scale)).join(',')})`;
}

/** 반투명 글자는 아래 외곽선이 비쳐 얼룩지므로, 어두운 바탕에 얹었을 때와 같은 불투명 색으로 바꾼다 */
export function solid(color) {
  const match = /^rgba\(([^)]+)\)$/.exec(color || '');
  if (!match) return color;
  const [r, g, b, a] = match[1].split(',').map(Number);
  if (a >= 0.99) return color;
  return `rgb(${[r, g, b].map((v) => Math.round(v * a + 12 * (1 - a))).join(',')})`;
}
