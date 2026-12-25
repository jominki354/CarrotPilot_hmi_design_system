/* C3 신호등이 보일지와 그 자리. 화면 위쪽 가운데, 상태 줄 바로 아래다. 알림 카드가 나오면 그 아래로 내려간다 */
import { settled } from '../core/motion.js';
import { mix } from '../core/number.js';
import { trafficSignal } from '../core/state.js';
import { layoutNoticeCards } from './notice-cards.js';

export const RED = 1;
export const GREEN = 2;
export const AMBER = 3;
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

const GLIDE = 0.08; // 자리를 옮기는 빠르기(초)
const CLEAR = 14; // 신호등과 앞차 박스 사이

/** 카드가 나타나거나 사라지면 튀지 않고 짧게 미끄러진다 */
function glide(ui, want, still) {
  const { memory, time } = ui;
  const m = memory.signalTop;
  const dt = m ? time - m.time : 9;
  const top = still || dt < 0 || dt > 0.35 || Math.abs(want - m.top) < 0.5 ? want : m.top + (want - m.top) * (1 - Math.exp(-dt / GLIDE));
  memory.signalTop = { time, top };
  return top;
}

export function layoutSignalLight(ui) {
  const t = ui.tokens('traffic-light');
  const now = settledSignal(ui, t);
  const shown = mix(now.from ? 1 : 0, now.value ? 1 : 0, now.k);
  const top = glide(ui, layoutNoticeCards(ui).end + t.gap, shown < 0.01);
  return { now, shown, x: ui.screen.width / 2, y: top + t.height / 2 };
}

/** 도로 위 그림이 올라갈 수 있는 가장 높은 자리. 앞차 박스는 카드와 신호등보다 위로 올라가지 않는다 */
export function roadTop(ui) {
  const { end } = layoutNoticeCards(ui);
  const t = ui.tokens('traffic-light');
  return settledSignal(ui, t).value ? end + t.gap + t.height + CLEAR : end;
}
