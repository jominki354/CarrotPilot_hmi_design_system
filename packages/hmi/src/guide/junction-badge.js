import { drawText, weight } from '../core/text.js';

export const junctionBadgeMeta = {
  id: 'junction-badge', name: '분기 배지', group: 'guide', devices: ['c3'], tokens: ['junction-badge'],
  summary: '지나는 분기나 나들목 이름. C4 에서는 위쪽 상태 줄에 이어 적습니다.',
};

export function drawJunctionBadge(ui) {
  const { junctionBadge } = ui.frame;
  if (!junctionBadge) return;
  const t = ui.tokens('junction-badge');
  drawText(ui, junctionBadge, ui.screen.padX, ui.screen.height - ui.screen.bottom - t.lift, { size: t.size, weight: weight.value, color: t.color, maxWidth: t.maxWidth });
}
