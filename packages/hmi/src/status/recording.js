/* 녹화 표시. 빨간 점과 REC. 점은 늘 켜져 있고 둘레의 빛만 천천히 숨 쉰다. 시각과 시동 대기가 함께 쓴다 */
import { drawGlow } from '../core/glow.js';
import { mix } from '../core/number.js';
import { fillCircle } from '../core/shape.js';
import { drawText, outlineColor, outlineWidth, weight } from '../core/text.js';
import { RECORDING } from '../layout/clock-text.js';

/** x 는 왼쪽 끝, y 는 글자 밑줄. still 이면 빛도 가만히 있다 */
export function drawRecording(ui, x, y, still = false) {
  const { ctx } = ui;
  const t = ui.tokens('clock');
  const [cx, cy] = [x + t.dot, y - t.recSize * 0.36];
  const breath = still ? 1 : 0.5 + 0.5 * Math.cos(((ui.time * 1000) / t.glowPeriod) * 2 * Math.PI);
  const reach = t.dot * t.glowScale;
  drawGlow(ctx, cx, cy, reach, reach, t.recording, mix(t.glowMin, t.glowMax, breath));
  fillCircle(ctx, cx, cy, t.dot + outlineWidth(ui, t.recSize), outlineColor(ui));
  fillCircle(ctx, cx, cy, t.dot, t.recording);
  drawText(ui, RECORDING, x + t.dot * 2 + t.dotGap, y, { size: t.recSize, weight: weight.value, color: t.recInk });
}
