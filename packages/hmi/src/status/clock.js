import { num } from '../core/number.js';
import { fillCircle } from '../core/shape.js';
import { drawNumber, drawText, weight } from '../core/text.js';
import { clockText, fitClock } from '../layout/clock-text.js';

export const clockMeta = {
  id: 'clock', name: '시각·날짜', group: 'status', devices: ['c3', 'c4'], tokens: ['clock'],
  summary: '왼쪽 위의 시각과 날짜. 녹화 중이면 작은 빨간 점이 함께 섭니다.',
};

const TIME_ONLY = 2;
const DATE_ONLY = 3;

function drawWide(ui, t, showTime, showDate) {
  const { ctx, screen, frame } = ui;
  const { time, date } = clockText(ui);
  const both = showTime && showDate ? fitClock(ui, t, weight.text) : null;
  if (showTime) {
    const width = drawNumber(ui, time, screen.padX - (both ? both.slack : 0), t.y, { size: t.size, color: t.color, tracking: t.tracking });
    if (frame.recording) fillCircle(ctx, screen.padX + width + t.dotGap, t.dotY, t.dot, t.recording);
  }
  if (showDate) drawText(ui, date, screen.padX + 2, both ? t.dateY : t.dateOnlyY, { size: both ? both.dateSize : t.dateSize, color: t.color });
}

function drawCompact(ui, t, showTime, showDate) {
  const { time, date } = clockText(ui);
  const both = showTime && showDate ? fitClock(ui, t, weight.value) : null;
  if (showTime) drawNumber(ui, time, t.x - (both ? both.slack : 0), both ? t.y : t.yAlone, { size: both ? t.size : t.sizeAlone, weight: weight.value, color: t.color, tracking: t.tracking });
  if (showDate) drawText(ui, date, t.x, both ? t.dateY : t.dateYAlone, { size: both ? both.dateSize : t.dateSizeAlone, color: t.color });
  if (ui.frame.recording) fillCircle(ui.ctx, t.dotX, t.dotY, t.dot, t.recording);
}

export function drawClock(ui) {
  const t = ui.tokens('clock');
  const mode = num(ui.frame.showDateTime, 1);
  const showTime = mode === 1 || mode === TIME_ONLY;
  const showDate = mode === 1 || mode === DATE_ONLY;
  if (ui.big) drawWide(ui, t, showTime, showDate);
  else drawCompact(ui, t, showTime, showDate);
}
