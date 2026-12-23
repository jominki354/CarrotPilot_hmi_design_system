/* 위쪽 가운데 글자(상태 줄 · 경고 · 자동 방향지시등 안내)가 끝나는 높이. 앞차 박스는 이보다 위로 올라가지 않는다 */
export function indicatorY(ui) {
  const t = ui.tokens('auto-signal');
  const { alert } = ui.frame;
  if (!alert) return t.y;
  return alert.size === 2 ? t.yUnderTwoLines : t.yUnderAlert;
}

const TAG_ROW_END = 214;
const BELOW = 30;
const LOWEST = 580;

export function topTextEnd(ui) {
  const { alert, indicator } = ui.frame;
  const t = ui.tokens('alert');
  let end = TAG_ROW_END;
  if (alert) end = (alert.size === 2 ? t.subY : t.titleY) + BELOW;
  if (indicator?.text1 || indicator?.text2) end = indicatorY(ui) + (indicator.text2 ? ui.tokens('auto-signal').lineGap : 0) + BELOW;
  return Math.min(LOWEST, end);
}
