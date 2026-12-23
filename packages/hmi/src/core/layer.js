/*
 * 도로 그림이 글자 뒤로 지나갈 때, 글자 자리의 도로 그림만 부드럽게 덜어낸다.
 * 어두운 판을 덧대지 않으므로 카메라 영상은 그대로 보인다.
 * 네이티브에서는 별도 화면 없이 도로 셰이더에서 둥근 사각형 거리로 한 번에 계산한다.
 */
import { fillRounded } from './shape.js';

const layers = new WeakMap();
function layerFor(canvas) {
  if (!layers.has(canvas)) layers.set(canvas, { ctx: document.createElement('canvas').getContext('2d'), mask: null });
  const layer = layers.get(canvas);
  const target = layer.ctx.canvas;
  if (target.width !== canvas.width || target.height !== canvas.height) { target.width = canvas.width; target.height = canvas.height; }
  return layer;
}

/** 비울 자리는 거의 바뀌지 않으므로 흐린 마스크를 한 번 구워 다시 쓴다 */
function bakeMask(layer, areas, width, height, t) {
  const key = `${width}|${areas.map((a) => [a.x, a.y, a.w, a.h].map(Math.round).join()).join(';')}`;
  if (layer.mask?.key === key) return layer.mask.canvas;
  const k = t.maskScale;
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.canvas.width = Math.ceil(width * k);
  ctx.canvas.height = Math.ceil(height * k);
  ctx.filter = `blur(${t.maskBlur}px)`;
  for (const a of areas) fillRounded(ctx, a.x * k, a.y * k, a.w * k, a.h * k, t.maskRadius, '#000000');
  layer.mask = { key, canvas: ctx.canvas };
  return ctx.canvas;
}

/**
 * draw 가 그린 것에서 areas 를 strength 만큼 덜어내고 원래 화면에 얹는다.
 * holes 는 흐리지 않고 또렷하게 비우는 자리(앞차 박스 안).
 */
export function drawThinned(ui, areas, strength, holes, draw) {
  if (!areas?.length) { draw(); return; }
  const main = ui.ctx;
  const t = ui.tokens('road-layer');
  const layer = layerFor(main.canvas);
  const { ctx } = layer;
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(main.getTransform());
  ui.ctx = ctx;
  draw();
  ui.ctx = main;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = strength;
  ctx.drawImage(bakeMask(layer, areas, width, height, t), 0, 0, width, height);
  ctx.globalAlpha = 1;
  for (const hole of holes || []) fillRounded(ctx, hole.x, hole.y, hole.w, hole.h, hole.r, `rgba(0,0,0,${Math.max(strength, t.holeStrength)})`);
  ctx.restore();
  main.save();
  main.setTransform(1, 0, 0, 1, 0, 0);
  main.drawImage(ctx.canvas, 0, 0);
  main.restore();
}
