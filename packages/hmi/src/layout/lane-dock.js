/* 가운데 아래. 길 위에 눕힌 차로 안내를 바닥에 붙이고 바로 위에 lanemode / laneless 를 둔다. 안내가 없으면 글자가 바닥 줄에 선다 */
export function layoutLaneDock(ui, laneInfo = ui.frame.laneInfo) {
  const lane = ui.tokens('lane-guide');
  const mode = ui.tokens('lane-mode');
  const { height } = ui.screen;
  const count = laneInfo?.count > 0 ? Math.min(laneInfo.count, 12) : 0;
  const step = count ? Math.min(lane.maxCell, lane.maxWidth / count) : 0; // 눕히기 전 한 칸
  return {
    count,
    step,
    width: count * step * lane.near, // 화면에서 가장 넓은 아래 끝
    labelY: count ? height - lane.height - mode.gap : height - mode.bottom,
  };
}
