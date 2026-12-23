export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const mix = (a, b, k) => a + (b - a) * k;

/** 숫자(또는 숫자로 된 문자열)가 아니면 대신 쓸 값을 돌려준다. 참·거짓은 숫자로 보지 않는다 */
export function num(v, fallback = 0) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : fallback;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v)) return +v;
  return fallback;
}
