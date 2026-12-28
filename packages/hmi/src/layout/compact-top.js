/*
 * C4 위쪽 글자 두 줄. 시각이 끝나는 자리에서 시작해 제한속도 앞에서 멈춘다.
 *   첫 줄   CPU · SR
 *   둘째 줄 eGPU · Jetson → 남는 폭에 비전 상태 · 분기 배지 · NAVI · 길 이름. 녹화 중이면 오른쪽 끝을 녹화 표시에 내준다
 */
import { num } from '../core/number.js';
import { fitLines, measureNumber, measureText, weight } from '../core/text.js';
import { computeState } from './compute-state.js';
import { clockText, fitClock, recordingWidth } from './clock-text.js';

export const showsDebugRow = (ui) => num(ui.options.params?.ShowDebugUI) !== 0;

/** 시각과 날짜가 차지하는 폭 */
function clockWidth(ui, t) {
  const { ctx } = ui;
  const { time, date } = clockText(ui);
  const mode = num(ui.frame.showDateTime, 1);
  if (mode === 1) return fitClock(ui, t, weight.value).width;
  if (mode === 2) return measureNumber(ctx, time, t.sizeAlone, weight.value) + t.tracking * (time.length - 1);
  return mode === 3 ? measureText(ctx, date, t.dateSizeAlone, weight.text) : 0;
}

export function layoutCompactTop(ui) {
  const { ctx, frame } = ui;
  const clock = ui.tokens('clock');
  const link = ui.tokens('link-status');
  const badgeT = ui.tokens('compute-badge');
  const clockW = clockWidth(ui, clock);
  const start = clock.x + (clockW ? clockW + ui.tokens('device-status').clockGap : 0); // 시각과 날짜를 모두 끄면 그 자리에서 시작한다
  const recordingX = ui.screen.contentWidth - link.rightInset - recordingWidth(ui);
  const limit = frame.recording ? recordingX - clock.recGap : ui.screen.contentWidth - link.rightInset;

  const state = computeState(ui);
  let badge = null;
  let x = start;
  if (state) {
    const width = limit - start - badgeT.textX;
    const { lines } = fitLines(ctx, state.label, width, badgeT.size, badgeT.size);
    badge = { ...state, x: start, width, lines: lines.slice(0, 2) };
    x = lines.length > 1 ? limit : start + badgeT.textX + measureText(ctx, state.label, badgeT.size, weight.text) + link.gap;
  }

  const road = showsDebugRow(ui) ? String(frame.carrotRoadName || frame.tbt?.roadName || '') : '';
  const items = [
    frame.shareData && frame.vision ? `VIS ${frame.vision.state || 'ON'}` : '',
    frame.junctionBadge,
    frame.navi,
    road && !/^route=/.test(road) ? road : '',
  ].filter(Boolean).map(String);
  return { start, badge, recordingX, line: items.length && limit - x > 40 ? { text: items.join('  '), x, maxWidth: limit - x } : null };
}
