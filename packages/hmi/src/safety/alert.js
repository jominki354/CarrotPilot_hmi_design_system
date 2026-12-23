import { alpha } from '../core/color.js';
import { presence, stay } from '../core/motion.js';
import { linearFade } from '../core/shape.js';
import { drawText, fitLines, weight } from '../core/text.js';
import { alertColor } from '../core/state.js';

export const alertMeta = {
  id: 'alert', name: '경고', group: 'safety', devices: ['c3', 'c4'], tokens: ['alert'],
  summary: '작은 안내, 중간 경고, 전체 화면 경고 세 단계. 어느 단계도 카메라를 덮지 않습니다.',
};

/** 가장 높은 단계: 화면을 덮는 대신 네 변을 굵은 색으로 감싼다 */
function drawTakeoverFrame(ui, alert, width, height, t) {
  const { ctx } = ui;
  const color = alertColor(ui, alert);
  const across = t.reach;
  const down = t.reach * 0.7;
  const bands = [
    [[0, 0, across, 0], [0, 0, across, height]],
    [[width, 0, width - across, 0], [width - across, 0, across, height]],
    [[0, 0, 0, down], [0, 0, width, down]],
    [[0, height, 0, height - down], [0, height - down, width, down]],
  ];
  for (const [line, rect] of bands) {
    ctx.fillStyle = linearFade(ctx, ...line, [[0, alpha(color, t.frameNear)], [0.4, alpha(color, t.frameMid)], [1, alpha(color, 0)]]);
    ctx.fillRect(...rect);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = t.frame;
  ctx.strokeRect(t.frame / 2, t.frame / 2, width - t.frame, height - t.frame);
}

export function drawFullAlert(ui, width) {
  const { ctx, frame: { alert }, screen: { height }, big } = ui;
  const t = ui.tokens('alert');
  const center = width / 2;
  const title = { weight: weight.value, color: t.info, align: 'center' };
  const sub = { size: t.subSize, color: t.sub, align: 'center' };
  drawTakeoverFrame(ui, alert, width, height, t);
  if (big) {
    drawText(ui, alert.text1, center, height / 2 - 16, { ...title, size: t.fullSize, maxWidth: width - 180 });
    if (alert.text2) drawText(ui, alert.text2, center, height / 2 + 96, { ...sub, maxWidth: width - 220 });
    return;
  }
  const { size, lines } = fitLines(ctx, alert.text1, width - 44, t.fullSize, t.fullMinSize);
  const two = lines.length > 1;
  lines.forEach((line, i) => drawText(ui, line, center, (two ? 100 : 122) + i * 44, { ...title, size, maxWidth: width - 36 }));
  if (alert.text2) drawText(ui, alert.text2, center, two ? 184 : 166, { ...sub, maxWidth: width - 40 });
}

function drawWideAlert(ui, alert, t) {
  const center = ui.screen.width / 2;
  const middle = alert.size === 2;
  drawText(ui, alert.text1, center, t.titleY, { size: middle ? t.midSize : t.smallSize, weight: weight.value, color: alertColor(ui, alert), align: 'center', maxWidth: t.maxWidth });
  if (middle && alert.text2) drawText(ui, alert.text2, center, t.subY, { size: t.subSize, color: t.sub, align: 'center', maxWidth: t.maxWidth });
}

function drawCompactAlert(ui, alert, t) {
  const width = ui.screen.contentWidth;
  const { size, lines } = fitLines(ui.ctx, alert.text1, width - 28, t.smallSize, t.minSize);
  const two = lines.length > 1;
  lines.forEach((line, i) => drawText(ui, line, width / 2, (two ? 112 : 130) + i * 40, { size, weight: weight.value, color: alertColor(ui, alert), align: 'center', maxWidth: width - 24 }));
  if (alert.text2) drawText(ui, alert.text2, width / 2, two ? 186 : 170, { size: t.subSize, color: t.sub, align: 'center', maxWidth: width - 28 });
}

export function drawAlert(ui) {
  const { ctx, frame } = ui;
  const t = ui.tokens('alert');
  if (!ui.big) { if (frame.alert) drawCompactAlert(ui, frame.alert, t); return; }
  const state = stay(ui, 'alert', frame.alert || null);
  if (!state) return;
  ctx.save();
  ctx.globalAlpha *= state.on ? 1 : presence(state); // 경고는 첫 프레임부터 또렷하다
  drawWideAlert(ui, state.data, t);
  ctx.restore();
}
