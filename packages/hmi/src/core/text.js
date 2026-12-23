/*
 * 글자. 카메라 위에서도 읽히도록 얇은 어두운 외곽선과 옅은 그림자를 함께 그린다.
 * 뒤에 판을 깔지 않으므로 카메라 영상이 가려지지 않는다.
 * 네이티브에서는 글자를 거리장으로 굽고 외곽선·그림자·채움을 셰이더 한 번에 끝낸다.
 */
import { ambient, font, outline, shadow } from '@carrot-hmi/tokens';
import { alpha, solid } from './color.js';
import { clamp, mix } from './number.js';

export const weight = font.weight;

function setFont(ctx, size, fontWeight) {
  ctx.font = `${fontWeight || weight.text} ${size}px ${font.family}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

export function measureText(ctx, value, size, fontWeight) {
  ctx.save();
  setFont(ctx, size, fontWeight);
  const width = ctx.measureText(value == null ? '' : String(value)).width;
  ctx.restore();
  return width;
}

/** 숫자 한 칸의 폭. 모든 숫자를 이 칸 가운데에 그리므로 값이 바뀌어도 옆이 밀리지 않는다 */
const digitCache = new Map();
export function digitWidth(ctx, size, fontWeight) {
  const key = `${size}|${fontWeight}`;
  if (digitCache.has(key)) return digitCache.get(key);
  ctx.save();
  setFont(ctx, size, fontWeight);
  let widest = 0;
  for (let d = 0; d <= 9; d++) widest = Math.max(widest, ctx.measureText(String(d)).width);
  ctx.restore();
  digitCache.set(key, widest);
  return widest;
}
export const clearTextCache = () => digitCache.clear();

export function measureNumber(ctx, value, size, fontWeight) {
  return [...String(value)].reduce((sum, ch) => sum + (/[0-9]/.test(ch) ? digitWidth(ctx, size, fontWeight) : measureText(ctx, ch, size, fontWeight)), 0);
}

/** 외곽선 한쪽 두께. 뒤가 하얄수록 조금 두껍다 */
export function outlineWidth(ui, size) {
  const o = outline[ui.device];
  return clamp(size * o.ratio, o.min, o.max) * mix(1, ambient.outlineGrow, ui.ambient.glare);
}
export const outlineColor = (ui, a = outline.alpha) => alpha(ui.color.scrim, mix(a, Math.max(a, ambient.outlineAlpha), ui.ambient.glare));

function strokeGlyphs(ui, text, x, y, size) {
  const { ctx, device, color } = ui;
  const s = shadow[device];
  const drop = clamp(size * shadow.ratio, s.min, s.max);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.shadowColor = alpha(color.scrim, mix(shadow.alpha, ambient.shadowAlpha, ui.ambient.glare));
  ctx.shadowOffsetX = drop * shadow.shiftX;
  ctx.shadowOffsetY = drop;
  ctx.shadowBlur = drop * shadow.blur;
  ctx.strokeStyle = outlineColor(ui);
  ctx.lineWidth = outlineWidth(ui, size) * 2;
  ctx.strokeText(text, x, y);
  ctx.restore();
}

function ellipsize(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(`${text.slice(0, mid)}…`).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo <= 0 ? '…' : `${text.slice(0, lo).trimEnd()}…`;
}

/**
 * 글자 한 줄. 그린 폭을 돌려준다.
 * @param {{size:number, weight?:number, color:string, align?:CanvasTextAlign, alpha?:number, maxWidth?:number}} style
 */
export function drawText(ui, value, x, y, style) {
  const { ctx } = ui;
  ctx.save();
  setFont(ctx, style.size, style.weight);
  ctx.textAlign = style.align || 'left';
  ctx.textBaseline = 'alphabetic';
  if (style.alpha !== undefined) ctx.globalAlpha *= style.alpha;
  let text = value == null ? '' : String(value);
  if (style.maxWidth > 0) text = ellipsize(ctx, text, style.maxWidth);
  strokeGlyphs(ui, text, x, y, style.size);
  ctx.fillStyle = ui.ink(solid(style.color));
  ctx.fillText(text, x, y);
  const { width } = ctx.measureText(text);
  ctx.restore();
  return width;
}

/** 자리가 고정된 숫자. 숫자마다 같은 폭의 칸을 쓴다 */
export function drawNumber(ui, value, x, y, style) {
  const { ctx } = ui;
  const text = String(value == null ? '--' : value);
  const fontWeight = style.weight || weight.text;
  const tracking = style.tracking || 0;
  const cell = digitWidth(ctx, style.size, fontWeight);
  ctx.save();
  setFont(ctx, style.size, fontWeight);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  if (style.alpha !== undefined) ctx.globalAlpha *= style.alpha;
  const widths = [...text].map((ch) => (/[0-9]/.test(ch) ? cell : ctx.measureText(ch).width));
  const total = widths.reduce((sum, w) => sum + w + tracking, 0) - (text.length ? tracking : 0);
  const left = style.align === 'right' ? x - total : style.align === 'center' ? x - total / 2 : x;
  const eachGlyph = (draw) => {
    let at = left;
    widths.forEach((w, i) => { draw(text[i], at + w / 2); at += w + tracking; });
  };
  eachGlyph((ch, cx) => strokeGlyphs(ui, ch, cx, y, style.size));
  ctx.fillStyle = ui.ink(solid(style.color));
  eachGlyph((ch, cx) => ctx.fillText(ch, cx, y));
  ctx.restore();
  return total;
}

/** 외곽선 없이 도형 안에 꽉 차게 놓는 숫자 (표지판). 실제 글자 모양의 가운데를 맞춘다 */
export function drawFittedNumber(ctx, value, cx, cy, maxWidth, maxSize, scale, color) {
  const text = String(value);
  const probe = measureText(ctx, text, 100, weight.value);
  const size = Math.min((100 * maxWidth) / probe, maxSize) * scale;
  setFont(ctx, size, weight.value);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  const m = ctx.measureText(text);
  ctx.fillText(text, cx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

/** 말줄임 대신 먼저 글자를 줄이고, 그래도 길면 두 줄로 나눈다 */
export function fitLines(ctx, value, maxWidth, size, minSize) {
  const text = String(value || '');
  for (let s = size; s >= minSize; s -= 2) {
    if (measureText(ctx, text, s, weight.value) <= maxWidth) return { size: s, lines: [text] };
  }
  const words = text.split(' ');
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const width = Math.max(...lines.map((l) => measureText(ctx, l, minSize, weight.value)));
    if (!best || width < best.width) best = { width, lines };
  }
  return { size: minSize, lines: best ? best.lines : [text] };
}
