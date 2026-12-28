/*
 * 글자. 카메라 위에서도 읽히도록 얇은 어두운 외곽선과 둘레로 번지는 음영을 함께 그린다.
 * 알림 카드를 빼면 뒤에 판을 깔지 않으므로 카메라 영상이 가려지지 않는다.
 * 네이티브에서는 글자를 거리장으로 굽고 외곽선·그림자·채움을 셰이더 한 번에 끝낸다.
 */
import { ambient, badge, font, outline, shadow } from '@carrot-hmi/tokens';
import { alpha, solid } from './color.js';
import { clamp, mix } from './number.js';
import { fillRounded } from './shape.js';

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

/** 세 자리의 첫 1 은 제 폭만 쓴다. 100 에서 1 이 멀리 떨어져 보이지 않는다 */
const isSnug = (text) => text.length === 3 && text[0] === '1';

/** snug 로 적은 숫자의 폭 */
export function measureSnug(ctx, value, size, fontWeight) {
  const text = String(value);
  const width = measureNumber(ctx, text, size, fontWeight);
  return isSnug(text) ? width - digitWidth(ctx, size, fontWeight) + measureText(ctx, '1', size, fontWeight) : width;
}

/** 이어 쓴 글의 폭. 숫자만 한 칸씩 잡아 값이 바뀌어도 폭이 같다 */
export function measureSteady(ctx, value, size, fontWeight) {
  const digits = String(value).match(/[0-9]/g) || [];
  return digits.reduce((sum, digit) => sum + digitWidth(ctx, size, fontWeight) - measureText(ctx, digit, size, fontWeight), measureText(ctx, value, size, fontWeight));
}

/** 외곽선 한쪽 두께. 뒤가 하얄수록 조금 두껍다 */
export function outlineWidth(ui, size) {
  const o = outline[ui.device];
  return clamp(size * o.ratio, o.min, o.max) * mix(1, ambient.outlineGrow, ui.ambient.glare);
}
export const outlineColor = (ui, a = outline.alpha) => alpha(ui.color.scrim, mix(a, Math.max(a, ambient.outlineAlpha), ui.ambient.glare));

function strokeGlyphs(ui, text, x, y, size) {
  const { ctx, device, color } = ui;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.shadowColor = alpha(color.scrim, mix(shadow.alpha, ambient.shadowAlpha, ui.ambient.glare));
  // shadowBlur 는 시그마의 두 배이고 화면 배율을 따르지 않는다
  ctx.shadowBlur = Math.min(size * shadow.ratio, shadow[device].max) * 2 * Math.hypot(ctx.getTransform().a, ctx.getTransform().b);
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
 * 카드 위 글자는 이미 어두운 판이 있으므로 plain 으로 외곽선을 뺀다.
 * @param {{size:number, weight?:number, color:string, align?:CanvasTextAlign, alpha?:number, maxWidth?:number, plain?:boolean}} style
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
  if (!style.plain) strokeGlyphs(ui, text, x, y, style.size);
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
  const snug = style.snug && isSnug(text);
  const widths = [...text].map((ch, i) => (/[0-9]/.test(ch) && !(snug && i === 0) ? cell : ctx.measureText(ch).width));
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

/**
 * 작은 글자로 위험을 알릴 때. 빨간 글자는 카메라 위에서 흐려지므로 빨간 판에 밝은 글자로 적는다.
 * 글자를 조금 줄여 판까지 원래 글자 자리에 들어가고, x 는 판의 끝이다. 판의 폭을 돌려준다.
 */
export function drawBadge(ui, value, x, y, style) {
  const { ctx } = ui;
  const size = Math.round(style.size * badge.scale);
  const pad = size * badge.padX;
  const maxWidth = style.maxWidth > 0 ? style.maxWidth - pad * 2 : undefined;
  const text = measureText(ctx, value, size, style.weight);
  const width = Math.min(text, maxWidth ?? text) + pad * 2;
  const left = style.align === 'right' ? x - width : style.align === 'center' ? x - width / 2 : x;
  ctx.save();
  if (style.alpha !== undefined) ctx.globalAlpha *= style.alpha;
  fillRounded(ctx, left, y - size * badge.rise, width, size * (badge.rise + badge.drop), size * badge.radius, alpha(badge.body, badge.alpha));
  drawText(ui, value, left + pad, y, { size, weight: style.weight, color: badge.ink, plain: true, maxWidth });
  ctx.restore();
  return width;
}

/** 외곽선 없이 도형 안에 꽉 차게 놓는 숫자 (표지판). 실제 글자 모양의 가운데를 맞춘다 */
export function drawFittedNumber(ctx, value, cx, cy, maxWidth, maxSize, color) {
  const text = String(value);
  const probe = measureText(ctx, text, 100, weight.value);
  const size = Math.min((100 * maxWidth) / probe, maxSize);
  setFont(ctx, size, weight.value);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  const m = ctx.measureText(text);
  ctx.fillText(text, cx - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
}

/** 띄어쓰기 없이도 줄을 바꿀 수 있는 곳. 한글·한자·가나·태국 글자 옆뿐이고 영어 낱말은 쪼개지 않는다. 문장부호 앞은 뺀다 */
const LOOSE = /[\u0e00-\u0e7f\u1100-\u11ff\u2e80-\uffff]/;
const STICKS_BACK = /[\u0e30-\u0e3a\u0e45-\u0e4e。、，！？.,!?)ーっゃゅょ]/;
const STICKS_FORWARD = /[\u0e40-\u0e44(]/;
const WORD_SHRINK = 0.75; // 낱말을 지키려고 가장 작은 크기에서 더 줄여도 되는 정도

/**
 * 말줄임 대신 글자를 minSize 까지 줄이고, 그래도 길면 두 줄로 나눈다. 두 줄로도 길면 들어갈 때까지 줄인다.
 * 줄바꿈이 적힌 글은 거기서 나눈다.
 */
export function fitLines(ctx, value, maxWidth, size, minSize, fontWeight = weight.value) {
  const text = String(value || '').trimEnd();
  const unit = (part) => Math.max(1e-3, measureText(ctx, part, 100, fontWeight) / 100);
  const fitted = maxWidth / unit(text);
  const written = text.indexOf('\n');
  if (fitted >= minSize && written < 0) return { size: Math.max(minSize, size - Math.ceil(Math.max(0, size - fitted) / 2) * 2), lines: [text] };
  const split = (cuts) => cuts.reduce((best, [end, start]) => {
    const lines = [text.slice(0, end), text.slice(start)];
    const wide = Math.max(...lines.map(unit));
    return best && best.wide <= wide ? best : { wide, lines };
  }, null);
  const at = [...text].length === text.length ? [...text].map((_, i) => i) : [];
  const words = split(written >= 0 ? [[written, written + 1]] : at.filter((i) => text[i] === ' ' && text[i + 1] !== ':').map((i) => [i, i + 1]));
  const loose = () => split(at.filter((i) => i > 0 && (LOOSE.test(text[i - 1]) || LOOSE.test(text[i])) && !STICKS_FORWARD.test(text[i - 1]) && !STICKS_BACK.test(text[i])).map((i) => [i, i]));
  // 낱말을 쪼개느니 글자를 더 줄인다
  const best = (words && maxWidth / words.wide >= minSize * WORD_SHRINK && words) || loose() || words;
  if (!best) return { size: fitted, lines: [text] };
  return { size: Math.min(minSize, maxWidth / best.wide), lines: [best.lines[0].trimEnd(), best.lines[1].trimStart()] };
}
