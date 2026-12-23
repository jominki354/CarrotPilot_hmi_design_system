import { presence, stay } from '../core/motion.js';
import { drawText, weight } from '../core/text.js';
import { indicatorY } from '../layout/top-text.js';

export const autoSignalMeta = {
  id: 'auto-signal', name: '자동 방향지시등', group: 'safety', devices: ['c3', 'c4'], tokens: ['auto-signal'],
  summary: '당근이 방향지시등을 켜려 할 때 준비·요청·확인·종료를 두 줄로 알립니다.',
};

const colorFor = (status, t) => (status === 'confirmed' ? t.confirmed : status === 'ended' ? t.ended : t.color);

/** 방향이 문구에만 있으면 놓치기 쉬워 글자 옆에 꺾쇠를 붙인다 */
function withArrow(text) {
  const prefixed = /^[좌우] ·/.test(text);
  if ((prefixed ? /^좌/ : /좌|left|左/i).test(text)) return `‹  ${text}`;
  if ((prefixed ? /^우/ : /우|right|右/i).test(text)) return `${text}  ›`;
  return text;
}

export function drawAutoSignal(ui) {
  const { ctx, frame, big } = ui;
  const t = ui.tokens('auto-signal');
  const now = frame.indicator?.text1 || frame.indicator?.text2 ? frame.indicator : null;
  if (!big) {
    if (!now?.text1) return;
    drawText(ui, now.text1, t.x, t.y, { size: t.size, weight: weight.value, color: colorFor(now.status, t), align: 'center', maxWidth: t.maxWidth });
    if (now.text2) drawText(ui, now.text2, t.x, t.y + t.lineGap, { size: t.subSize, color: t.color, align: 'center', maxWidth: t.maxWidth });
    return;
  }
  const state = stay(ui, 'indicator', now);
  if (!state || (!state.on && frame.alert)) return;
  const { data } = state;
  const center = ui.screen.width / 2;
  const y = indicatorY(ui);
  ctx.save();
  ctx.globalAlpha *= presence(state);
  drawText(ui, withArrow(data.text1 || ''), center, y, { size: t.size, weight: weight.value, color: colorFor(data.status, t), align: 'center', maxWidth: t.maxWidth });
  if (data.text2) drawText(ui, data.text2, center, y + t.lineGap, { size: t.subSize, color: t.color, align: 'center', maxWidth: t.maxWidth });
  ctx.restore();
}
