import { images as urls } from '@carrot-hmi/brand';

const cache = new Map();
const tinted = new Map();

/** 그림을 모두 읽어 둔다. 처음 나타날 때 한 박자 비지 않게 화면을 켜기 전에 부른다 */
export function loadImages() {
  return Promise.all(Object.keys(urls).map((name) => {
    if (!cache.has(name)) {
      const image = new Image();
      image.src = urls[name];
      cache.set(name, { image, ready: image.decode().then(() => { cache.get(name).loaded = true; }) });
    }
    return cache.get(name).ready;
  }));
}

export const getImage = (name) => (cache.get(name)?.loaded ? cache.get(name).image : null);

/** 그림의 모양만 남기고 한 색으로 칠한다 */
export function getTinted(name, color) {
  const image = getImage(name);
  if (!image) return null;
  const key = `${name}|${color}`;
  if (!tinted.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    tinted.set(key, canvas);
  }
  return tinted.get(key);
}
