import { presence, stay } from '../core/motion.js';
import { drawText, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const speedReasonMeta = {
  id: 'speed-reason', name: '속도 이유', group: 'drive', devices: ['c3', 'c4'], tokens: ['speed-reason', 'speed-block'],
  summary: 'vturn, cam, eco, curve 처럼 설정속도와 다르게 달리는 까닭과 그 속도입니다.',
};

export function drawSpeedReason(ui) {
  const { reason } = layoutSpeedBlock(ui);
  const state = stay(ui, 'reason', reason);
  if (!state || (!state.on && !ui.big && ui.frame.indicator)) return;
  const r = state.data;
  drawText(ui, r.text, r.x, r.y, { size: r.size, weight: weight.text, color: r.color, alpha: presence(state) * (1 - (ui.memory.setSpeedSwell?.k || 0)) }); // 커진 설정속도에 자리를 비켜 준다
}
