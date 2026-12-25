import { clamp } from '../core/number.js';
import { digitWidth, measureNumber, measureText, weight } from '../core/text.js';
import { localizeDate } from '../core/words.js';

/** 화면 시각. 프레임에 시각이 없으면 부르는 쪽이 준 시계를 쓴다 */
export function clockText(ui) {
  const own = ui.frame.clock || {};
  const given = ui.options.clock || {};
  return { time: own.hm || given.hm || '14:32', date: localizeDate(own.date || given.date || '12-23(수)', ui.words) };
}

/**
 * 시각과 날짜를 한 덩어리로 맞춘다. 첫 숫자를 왼쪽 끝에 붙이고, 날짜는 시각과 폭이 같아지는 크기로 적는다.
 * 분이 바뀌어도 움직이지 않는다. 시각의 폭은 숫자 칸으로 재고 날짜의 크기는 날이 바뀔 때만 달라진다
 */
export function fitClock(ui, t, timeWeight) {
  const { ctx } = ui;
  const { time, date } = clockText(ui);
  const slack = (digitWidth(ctx, t.size, timeWeight) - measureText(ctx, time[0], t.size, timeWeight)) / 2;
  const width = measureNumber(ctx, time, t.size, timeWeight) + t.tracking * (time.length - 1) - slack;
  const dateSize = clamp((t.dateSize * width) / measureText(ctx, date, t.dateSize, weight.text), t.dateMin, t.dateMax);
  return { time, date, slack, dateSize, width: Math.max(width, measureText(ctx, date, dateSize, weight.text)) };
}

export const RECORDING = 'REC';

/** 녹화 표시의 폭 */
export function recordingWidth(ui) {
  const t = ui.tokens('clock');
  return t.dot * 2 + t.dotGap + measureText(ui.ctx, RECORDING, t.recSize, weight.value);
}
