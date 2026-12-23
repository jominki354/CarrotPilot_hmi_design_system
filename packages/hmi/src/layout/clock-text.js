import { localizeDate } from '../core/words.js';

/** 화면 시각. 프레임에 시각이 없으면 부르는 쪽이 준 시계를 쓴다 */
export function clockText(ui) {
  const own = ui.frame.clock || {};
  const given = ui.options.clock || {};
  return { time: own.hm || given.hm || '14:32', date: localizeDate(own.date || given.date || '12-23(수)', ui.words) };
}
