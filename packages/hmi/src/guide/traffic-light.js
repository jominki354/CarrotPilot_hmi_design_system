import { plate } from '@carrot-hmi/tokens';
import { alpha, mixColor } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { clamp } from '../core/number.js';
import { fillCircle, fillRounded, strokeRounded } from '../core/shape.js';
import { AMBER, GREEN, RED, layoutSignalLight } from '../layout/signal-light.js';

export const trafficLightMeta = {
  id: 'traffic-light', name: '신호등', group: 'guide', devices: ['c3'], tokens: ['traffic-light'],
  summary: '카메라가 본 신호를 위쪽 가운데에 가로 세 칸 신호등으로. 색을 구별하기 어려워도 켜진 자리로 읽히고, 신호를 잠깐 놓쳐도 깜박이지 않습니다.',
};

const LENS_GAP = 0.29; // 전체 폭 대비

/** 두 색이 겹치지 않게, 앞의 것이 다 물러난 뒤 새 것이 나온다 */
function shareInTurn(now, value) {
  if (now.from === now.value) return value === now.value ? 1 : 0;
  if (value === now.value) return clamp(now.k * 2 - 1, 0, 1);
  return value === now.from ? clamp(1 - now.k * 2, 0, 1) : 0;
}

export function drawTrafficLight(ui) {
  const { ctx } = ui;
  const t = ui.tokens('traffic-light');
  const { now, shown, x, y } = layoutSignalLight(ui);
  if (shown < 0.01) return;
  const { width: w, height: h } = t;
  const left = x - w / 2;
  // 깜깜한 영상 위에서는 검은 몸통이 묻힌다. 몸통, 둘레, 꺼진 렌즈를 밝혀 등 모양과 켜진 자리를 남긴다
  const { night } = ui;
  const top = y - h / 2;
  const lenses = [[RED, t.red, -1], [AMBER, t.amber, 0], [GREEN, t.green, 1]]
    .map(([id, color, column]) => ({ id, color, x: x + column * w * LENS_GAP, lit: shareInTurn(now, id) }));

  ctx.save();
  ctx.globalAlpha *= shown;
  for (const lens of lenses) {
    if (lens.id !== AMBER && lens.lit > 0) drawGlow(ctx, lens.x, y, t.glow, t.glow, lens.color, t.glowAlpha * lens.lit);
  }
  ctx.save();
  ctx.shadowColor = alpha(ui.color.scrim, plate.shadowAlpha);
  ctx.shadowBlur = t.shadowBlur;
  ctx.shadowOffsetY = t.shadowY;
  fillRounded(ctx, left, top, w, h, h / 2, alpha(mixColor(t.body, t.nightBody, night(0, 1)), night(t.bodyAlpha, t.nightBodyAlpha)));
  ctx.restore();
  strokeRounded(ctx, left, top, w, h, h / 2, alpha(t.rim, night(t.rimAlpha, t.nightRimAlpha)), t.rimWidth);

  for (const lens of lenses) {
    fillCircle(ctx, lens.x, y, t.lens, alpha(lens.color, night(t.dimAlpha, t.nightDimAlpha)));
    if (lens.lit <= 0) continue;
    fillCircle(ctx, lens.x, y, t.lens * t.litScale, alpha(mixColor(lens.color, t.shine, night(0, t.nightLitMix)), lens.lit));
    fillCircle(ctx, lens.x - t.lens * 0.26, y - t.lens * 0.26, t.lens * 0.28, alpha(t.shine, t.shineAlpha * lens.lit));
  }
  drawPause(ctx, x, y, t, shareInTurn(now, 'paused'));
  ctx.restore();
}

/** 신호 감지를 멈춘 동안 렌즈를 눌러 두고 일시정지 표시를 얹는다 */
function drawPause(ctx, x, y, t, k) {
  if (k <= 0) return;
  const { width: w, height: h } = t;
  fillRounded(ctx, x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4, h / 2 - 2, alpha(t.body, t.pausedAlpha * k));
  for (const barX of [x - 17, x + 7]) fillRounded(ctx, barX, y - 22, 10, 44, 2, alpha(t.pause, k));
}
