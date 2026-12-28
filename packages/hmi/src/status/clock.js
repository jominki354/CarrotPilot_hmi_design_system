import { num } from '../core/number.js';
import { drawNumber, drawText, weight } from '../core/text.js';
import { clockText, fitClock } from '../layout/clock-text.js';
import { layoutCompactTop } from '../layout/compact-top.js';
import { drawRecording } from './recording.js';

export const clockMeta = {
  id: 'clock', name: '시각·날짜', group: 'status', devices: ['c3', 'c4'], tokens: ['clock'],
  summary: '왼쪽 위의 시각과 날짜. 녹화 중이면 빨간 점과 REC가 함께 섭니다.',
};

const TIME_ONLY = 2;
const DATE_ONLY = 3;

function drawWide(ui, t, showTime, showDate) {
  const { screen, frame } = ui;
  const { time, date } = clockText(ui);
  const fit = fitClock(ui, t, weight.text);
  const both = showTime && showDate;
  if (showTime) drawNumber(ui, time, screen.padX - fit.slack, t.y, { size: t.size, color: t.color, tracking: t.tracking });
  if (showDate) drawText(ui, date, screen.padX + 2, both ? t.dateY : t.y, { size: fit.dateSize, color: t.color }); // 혼자 남으면 첫 줄로 올라온다
  // 시각 줄은 기기 상태가 바로 이어지므로 비어 있는 아랫줄에 둔다
  if (!frame.recording) return;
  if (both) drawRecording(ui, screen.padX + fit.width + t.recGap, t.recY);
  else drawRecording(ui, screen.padX, showTime || showDate ? t.dateY : t.y);
}

function drawCompact(ui, t, showTime, showDate) {
  const { time, date } = clockText(ui);
  const both = showTime && showDate ? fitClock(ui, t, weight.value) : null;
  if (showTime) drawNumber(ui, time, t.x - (both ? both.slack : 0), both ? t.y : t.yAlone, { size: both ? t.size : t.sizeAlone, weight: weight.value, color: t.color, tracking: t.tracking });
  if (showDate) drawText(ui, date, t.x, both ? t.dateY : t.dateYAlone, { size: both ? both.dateSize : t.dateSizeAlone, color: t.color });
  if (ui.frame.recording) drawRecording(ui, layoutCompactTop(ui).recordingX, t.recY);
}

export function drawClock(ui) {
  const t = ui.tokens('clock');
  const mode = num(ui.frame.showDateTime, 1);
  const showTime = mode === 1 || mode === TIME_ONLY;
  const showDate = mode === 1 || mode === DATE_ONLY;
  if (ui.big) drawWide(ui, t, showTime, showDate);
  else drawCompact(ui, t, showTime, showDate);
}
