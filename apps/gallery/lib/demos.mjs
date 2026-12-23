// 본문의 실제 화면 자리(.hmi-demo, .hmi-states)를 확인하고, 그리기 전에도 높이가 같도록 자리를 잡아 둔다.
import { ATTRIBUTES, parseAttributes } from './html.mjs';

export const SCREENS = { c3: [2160, 1080], c4: [536, 240] };
const FIGURE = new RegExp(`<figure\\b(${ATTRIBUTES})>`, 'g');
const STATES = new RegExp(`(<div\\b(${ATTRIBUTES}?\\sclass="[^"]*\\bhmi-states\\b[^"]*"${ATTRIBUTES})>)([\\s\\S]*?)</div>`, 'g');
const hasClass = (attributes, name) => (attributes.class ?? '').split(/\s+/).includes(name);
const words = (value) => (value ?? '').split(/\s+/).filter(Boolean);

export function prepareDemos(html, { componentIds, sceneIds, fail }) {
  let count = 0;

  function check(attributes) {
    const label = `화면 예시 ${attributes['data-scene'] ?? 'base'}`;
    const device = attributes['data-device'] ?? 'c3';
    if (!SCREENS[device]) fail(`${label}: 없는 기기 ${device}`);
    const [width, height] = SCREENS[device] ?? SCREENS.c3;
    let crop = [0, 0, width, height];
    if (attributes['data-crop'] !== undefined) {
      crop = words(attributes['data-crop']).map(Number);
      const [x, y, w, h] = crop;
      const valid = crop.length === 4 && crop.every(Number.isFinite) && w > 0 && h > 0;
      if (!valid || x < 0 || y < 0 || x + w > width || y + h > height) {
        fail(`${label}: data-crop="${attributes['data-crop']}" 이 ${width}×${height} 안에 있지 않습니다`);
        crop = [0, 0, width, height];
      }
    }
    for (const id of [...words(attributes['data-only']), ...words(attributes['data-hide'])]) {
      if (componentIds && !componentIds.has(id)) fail(`${label}: 없는 컴포넌트 ${id}`);
    }
    if (sceneIds && !sceneIds.has(attributes['data-scene'] ?? 'base')) fail(`${label}: 없는 장면`);
    if (attributes['data-at'] !== undefined && !Number.isFinite(Number(attributes['data-at']))) fail(`${label}: data-at 은 숫자입니다`);
    if (attributes['data-patch']) {
      try {
        JSON.parse(attributes['data-patch']);
      } catch (error) {
        fail(`${label}: data-patch 를 읽을 수 없습니다 (${error.message})`);
      }
    }
    count += 1;
    return crop;
  }

  const stage = (crop) => `<div class="hmi-demo__stage" style="aspect-ratio:${crop[2]}/${crop[3]}"><p class="hmi-demo__wait">화면을 불러오는 중입니다.</p></div>`;

  let out = html.replace(STATES, (match, open, source, inner) => {
    const parent = parseAttributes(source);
    if (/<div\b/.test(inner)) fail('.hmi-states 안에는 figure 만 둡니다');
    return `${open}${inner.replace(FIGURE, (tag, own) => {
      const crop = check({ ...parent, ...parseAttributes(own) });
      return `${tag}\n    ${stage(crop)}`;
    })}</div>`;
  });

  out = out.replace(FIGURE, (tag, source) => {
    const attributes = parseAttributes(source);
    if (!hasClass(attributes, 'hmi-demo')) return tag;
    const crop = check(attributes);
    const controls = 'data-play' in attributes || attributes['data-only'] ? '\n  <div class="hmi-demo__controls"></div>' : '';
    return `${tag}\n  ${stage(crop)}${controls}`;
  });

  return { html: out, count };
}
