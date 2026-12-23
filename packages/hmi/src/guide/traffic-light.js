import { alpha } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { change } from '../core/motion.js';
import { fillCircle, fillRounded, strokeRounded } from '../core/shape.js';
import { trafficSignal } from '../core/state.js';
import { layoutGuideBlock } from '../layout/guide-block.js';

export const trafficLightMeta = {
  id: 'traffic-light', name: '신호등', group: 'guide', devices: ['c3'], tokens: ['traffic-light'],
  summary: '카메라가 본 신호를 세 칸 신호등으로. 색을 구별하기 어려워도 켜진 자리로 읽힙니다.',
};

const RED = 1;
const GREEN = 2;
const LENS_GAP = 0.29; // 전체 높이 대비

/** 어느 렌즈가 켜지는지. 신호를 못 보면 신호 보조가 하려는 동작을 대신 보여준다 */
function litLenses({ paused, signal, assist }) {
  if (paused) return [false, false, false];
  if (signal) return [signal === RED, false, signal === GREEN];
  return [assist?.action === 1, assist?.action === 2 || assist?.color === 3, assist?.action === 3];
}

export function drawTrafficLight(ui) {
  const { ctx } = ui;
  const t = ui.tokens('traffic-light');
  const state = trafficSignal(ui.frame);
  const fresh = change(ui, 'signal', state ? state.signal : null);
  if (!state) return;
  const { x, y } = layoutGuideBlock(ui).light;
  const { width: w, height: h } = t;
  if (fresh > 0 && state.signal) {
    const red = state.signal === RED;
    drawGlow(ctx, x, y + (red ? -1 : 1) * h * LENS_GAP, t.glow, t.glow, red ? t.red : t.green, t.glowAlpha * fresh);
  }
  const left = x - w / 2;
  const top = y - h / 2;
  const { assist, paused } = state;
  const rim = (assist && [null, t.red, t.green, t.amber][assist.color]) || alpha(t.rim, assist ? t.assistRimAlpha : t.rimAlpha);
  ctx.save();
  ctx.shadowColor = alpha(ui.color.scrim, 0.82);
  ctx.shadowBlur = t.shadowBlur;
  ctx.shadowOffsetY = t.shadowY;
  fillRounded(ctx, left, top, w, h, w / 2, alpha(t.body, t.bodyAlpha));
  ctx.shadowColor = 'transparent';
  ctx.save();
  if (assist?.stale) ctx.globalAlpha *= t.staleAlpha;
  strokeRounded(ctx, left, top, w, h, w / 2, rim, assist ? t.assistWidth : t.rimWidth);
  ctx.restore();

  const lit = litLenses(state);
  [t.red, t.amber, t.green].forEach((color, i) => {
    const cy = y + (i - 1) * h * LENS_GAP;
    fillCircle(ctx, x, cy, t.lens, lit[i] ? color : alpha(color, t.dimAlpha));
    if (lit[i]) fillCircle(ctx, x - t.lens * 0.26, cy - t.lens * 0.26, t.lens * 0.28, alpha(t.shine, t.shineAlpha));
  });
  if (paused) {
    fillRounded(ctx, left + 2, top + 2, w - 4, h - 4, w / 2 - 2, alpha(t.body, t.pausedAlpha));
    for (const barX of [x - 17, x + 7]) fillRounded(ctx, barX, y - 22, 10, 44, 2, t.pause);
  }
  ctx.restore();
}
