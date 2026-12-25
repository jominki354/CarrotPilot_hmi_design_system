import { alpha } from '../core/color.js';
import { linearFade } from '../core/shape.js';
import { alertColor } from '../core/state.js';
import { layoutNoticeCards } from '../layout/notice-cards.js';
import { drawNoticeCard } from './notice-card.js';

export const alertMeta = {
  id: 'alert', name: '경고', group: 'safety', devices: ['c3', 'c4'], tokens: ['alert', 'notice-card'],
  summary: '작은 안내, 중간 경고, 전체 화면 경고 세 단계. 위에서 내려오는 카드 한 장이 단계에 따라 커지고 색이 바뀝니다. 앞길은 가리지 않습니다.',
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

/** 테두리의 빛은 속도와 차로 글자 아래에 깔아 글자색이 물들지 않게 한다. width 는 두르는 폭이고 C4 는 오른쪽 열을 뺀다 */
export function drawAlertFrame(ui, width) {
  const { ctx, memory } = ui;
  const { frame } = layoutNoticeCards(ui);
  if (frame <= 0.01) return;
  if (ui.frame.alert) memory.fullAlert = ui.frame.alert;
  ctx.save();
  ctx.globalAlpha *= frame;
  drawTakeoverFrame(ui, memory.fullAlert, width, ui.screen.height, ui.tokens('alert'));
  ctx.restore();
}

export function drawAlert(ui) {
  const { alert } = layoutNoticeCards(ui);
  if (alert) drawNoticeCard(ui, alert);
}
