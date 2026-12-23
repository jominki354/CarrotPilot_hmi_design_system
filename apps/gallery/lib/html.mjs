export const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export const decodeHtml = (value) => value
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&');

export const plainText = (html) => decodeHtml(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

// 따옴표 안의 > 까지 넘기는 여는 태그 하나
export const ATTRIBUTES = String.raw`(?:[^>"']|"[^"]*"|'[^']*')*`;

export function parseAttributes(source) {
  const out = {};
  for (const [, name, double, single, bare] of source.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
    out[name] = decodeHtml(double ?? single ?? bare ?? '');
  }
  return out;
}
