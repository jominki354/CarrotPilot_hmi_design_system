import { num } from './number.js';

export function formatDistance(meters) {
  const v = num(meters, null);
  if (v === null || v < 0) return '';
  return v < 1000 ? `${Math.round(v)}m` : `${(v / 1000).toFixed(1)}km`;
}

export function formatDuration(seconds, words) {
  const s = num(seconds, 0);
  if (s <= 0) return '';
  const minutes = Math.max(1, Math.round(s / 60));
  return minutes >= 60 ? words.hours(Math.floor(minutes / 60), minutes % 60) : words.minutes(minutes);
}

/** 지금 시각 + 남은 시간 = 도착 시각 */
export function arrivalClock(clock, seconds) {
  const match = /^(\d+):(\d+)/.exec(clock || '');
  if (!match) return '';
  const v = (+match[1] * 60 + +match[2] + Math.round(seconds / 60)) % 1440;
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
}
