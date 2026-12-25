import { layoutNoticeCards } from '../layout/notice-cards.js';
import { drawNoticeCard } from './notice-card.js';

export const autoSignalMeta = {
  id: 'auto-signal', name: '자동 방향지시등', group: 'safety', devices: ['c3', 'c4'], tokens: ['auto-signal', 'notice-card'],
  summary: '당근이 방향지시등을 켜려 할 때 준비·요청·확인·종료를 작은 카드로 알립니다.',
};

export function drawAutoSignal(ui) {
  const { signal } = layoutNoticeCards(ui);
  if (signal) drawNoticeCard(ui, signal);
}
