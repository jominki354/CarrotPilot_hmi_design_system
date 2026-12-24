import { alpha } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { settled } from '../core/motion.js';
import { clamp, mix } from '../core/number.js';
import { fillCircle, fillRounded, strokeRounded } from '../core/shape.js';
import { trafficSignal } from '../core/state.js';
import { layoutGuideBlock } from '../layout/guide-block.js';

export const trafficLightMeta = {
  id: 'traffic-light', name: '신호등', group: 'guide', devices: ['c3'], tokens: ['traffic-light'],
  summary: '카메라가 본 신호를 세 칸 신호등으로. 색을 구별하기 어려워도 켜진 자리로 읽히고, 신호를 잠깐 놓쳐도 깜박이지 않습니다.',
};

const RED = 1;
const GREEN = 2;
const AMBER = 3;
const LENS_GAP = 0.29; // 전체 높이 대비
const WAIT_MIXED = 1200; // 신호 보조가 노랑만 보고 할 일을 정하지 못한 상태를 받아들이기까지(ms)

/** 지금 알릴 것 하나. 카메라가 본 색이 먼저고, 없으면 신호 보조가 본 색, 그다음은 하려는 동작이다 */
function seenColor(state) {
  if (!state) return 0;
  const { paused, signal, assist } = state;
  if (paused) return 'paused';
  if (signal) return signal;
  if (!assist) return 0;
  if (assist.color === RED || assist.color === GREEN) return assist.color;
  return [0, RED, AMBER, GREEN][assist.action] || (assist.color === AMBER ? 'mixed' : 0);
}

/** 빨강은 바로, 초록과 노랑은 확실할 때, 놓친 것은 오래 이어질 때만 받아들인다 */
function settledSignal(ui, t) {
  const waits = { 0: t.waitLost, mixed: WAIT_MIXED, paused: t.waitPause, [RED]: t.waitRed, [GREEN]: t.waitColor, [AMBER]: t.waitColor };
  const seen = seenColor(trafficSignal(ui.frame));
  // 색을 모르게 된 것만으로 알던 색을 지우지 않는다
  const held = seen === 'mixed' && ui.memory['settled:signal']?.value;
  return settled(ui, 'signal', held || seen, (next) => waits[next] / 1000, t.fade / 1000);
}

/** 두 색이 겹치지 않게, 앞의 것이 다 물러난 뒤 새 것이 나온다 */
function shareInTurn(now, value) {
  if (now.from === now.value) return value === now.value ? 1 : 0;
  if (value === now.value) return clamp(now.k * 2 - 1, 0, 1);
  return value === now.from ? clamp(1 - now.k * 2, 0, 1) : 0;
}

export function drawTrafficLight(ui) {
  const { ctx } = ui;
  const t = ui.tokens('traffic-light');
  const now = settledSignal(ui, t);
  const shown = mix(now.from ? 1 : 0, now.value ? 1 : 0, now.k);
  if (shown < 0.01) return;
  const { x, y } = layoutGuideBlock(ui).light;
  const { width: w, height: h } = t;
  const left = x - w / 2;
  const top = y - h / 2;
  const lenses = [[RED, t.red, -1], [AMBER, t.amber, 0], [GREEN, t.green, 1]]
    .map(([id, color, row]) => ({ id, color, y: y + row * h * LENS_GAP, lit: shareInTurn(now, id) }));

  ctx.save();
  ctx.globalAlpha *= shown;
  for (const lens of lenses) {
    if (lens.id !== AMBER && lens.lit > 0) drawGlow(ctx, x, lens.y, t.glow, t.glow, lens.color, t.glowAlpha * lens.lit);
  }
  ctx.save();
  ctx.shadowColor = alpha(ui.color.scrim, 0.82);
  ctx.shadowBlur = t.shadowBlur;
  ctx.shadowOffsetY = t.shadowY;
  fillRounded(ctx, left, top, w, h, w / 2, alpha(t.body, t.bodyAlpha));
  ctx.restore();
  strokeRounded(ctx, left, top, w, h, w / 2, alpha(t.rim, t.rimAlpha), t.rimWidth);

  for (const lens of lenses) {
    fillCircle(ctx, x, lens.y, t.lens, alpha(lens.color, t.dimAlpha));
    if (lens.lit <= 0) continue;
    fillCircle(ctx, x, lens.y, t.lens * t.litScale, alpha(lens.color, lens.lit));
    fillCircle(ctx, x - t.lens * 0.26, lens.y - t.lens * 0.26, t.lens * 0.28, alpha(t.shine, t.shineAlpha * lens.lit));
  }
  drawPause(ctx, x, y, t, shareInTurn(now, 'paused'));
  ctx.restore();
}

/** 신호 감지를 멈춘 동안 렌즈를 눌러 두고 일시정지 표시를 얹는다 */
function drawPause(ctx, x, y, t, k) {
  if (k <= 0) return;
  const { width: w, height: h } = t;
  fillRounded(ctx, x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4, w / 2 - 2, alpha(t.body, t.pausedAlpha * k));
  for (const barX of [x - 17, x + 7]) fillRounded(ctx, barX, y - 22, 10, 44, 2, alpha(t.pause, k));
}
