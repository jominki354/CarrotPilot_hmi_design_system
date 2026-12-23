/*
 * 컴포넌트가 받는 한 벌(ui). 컴포넌트는 이것 말고 바깥 상태를 갖지 않는다.
 *   ctx     그릴 곳            frame  지금 차 상태
 *   device  c3 | c4           time   초. 모든 움직임은 이 값만 본다
 *   memory  이전 프레임 기억    calm   전체 화면 경고 중이라 흐름을 멈춤
 *   tokens(id)  그 컴포넌트의 토큰 (common + 기기별)
 *   ambient     밖의 밝기 { glare, dark }   ink(색)  밤에 살짝 누른 색
 */
import { color, component, font, layout } from '@carrot-hmi/tokens';
import { nightInk, readAmbient } from './ambient.js';
import { isFullAlert } from './state.js';
import { wordsFor } from './words.js';

const merged = new Map();
function tokensFor(id, device) {
  const key = `${id}|${device}`;
  if (!merged.has(key)) {
    const source = component[id];
    if (!source) throw new Error(`토큰이 없는 컴포넌트입니다: ${id}`);
    merged.set(key, Object.freeze({ ...source.common, ...source[device] }));
  }
  return merged.get(key);
}

export function createUi({ ctx, device, locale, frame, time, memory, options }) {
  const calm = isFullAlert(frame);
  const ambient = readAmbient(frame, memory, time);
  return {
    ctx, device, locale, frame, time, memory, options,
    big: device === 'c3',
    calm,
    ambient,
    ink: nightInk(calm ? 0 : ambient.dark),
    color,
    size: font[device],
    screen: layout[device],
    words: wordsFor(locale),
    tokens: (id) => tokensFor(id, device),
  };
}
