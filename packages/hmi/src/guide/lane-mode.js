import { mixColor } from '../core/color.js';
import { pointAt } from '../core/geometry.js';
import { drawLaid } from '../core/lay.js';
import { change } from '../core/motion.js';
import { HALF, pathInk, sheet, smooth } from '../core/road-paint.js';
import { drawText, weight } from '../core/text.js';
import { layoutLaneDock } from '../layout/lane-dock.js';

export const laneModeMeta = {
  id: 'lane-mode', name: 'lanemode·laneless', group: 'guide', devices: ['c3'], tokens: ['lane-mode'],
  summary: '차선을 보고 달리는지, 길 전체를 보고 달리는지. 길 위에 눕혀 늘 적고, 따라가는 두 선이 내 앞에서 밝습니다.',
};

const KEEP = 0.75; // 20 Hz 한 프레임 뒤에 남는 거리

/** 글자 밑줄 자리. 차로 안내가 나오고 들어갈 때 미끄러지듯 옮긴다 */
function followY(ui, goal) {
  const { memory, time } = ui;
  const m = memory.laneModeY;
  const dt = m ? time - m.time : 9;
  const y = dt < 0 || dt > 0.35 ? goal : goal + (m.y - goal) * KEEP ** (dt * 20);
  memory.laneModeY = { y, time };
  return y;
}

/** 길 위에 눕힌 글자. 흰색에 가깝게 두어 길에 묻히지 않는다. shift 는 길을 따라 옆으로 옮길 px */
export function drawLaneMode(ui, shift = 0) {
  const t = ui.tokens('lane-mode');
  const top = Math.round(followY(ui, layoutLaneDock(ui).labelY) - (t.baseline * t.height) / t.depth);
  const place = { middle: ui.screen.width / 2 + shift, top, tall: t.height, far: t.far, near: t.near };
  drawLaid(ui, 'lane-mode', [760, t.depth], place, (ctx) => {
    drawText({ ...ui, ctx }, ui.frame.activeLaneLine ? 'lanemode' : 'laneless', 380, t.baseline, { size: t.size, weight: weight.value, color: t.ink, align: 'center' });
  });
}

/** 무엇을 보고 달리는지: laneless 는 길의 두 선, lanemode 는 두 차선이 내 앞에서 밝다 */
export function drawGuideLight(ui, scene) {
  if (!ui.big || scene.path.length < 2) return;
  const t = ui.tokens('lane-mode');
  const following = !!ui.frame.activeLaneLine;
  const ink = mixColor(pathInk(ui, scene), t.ink, t.lightMix);
  const fresh = 1 + t.lightFresh * change(ui, 'laneMode', following);
  const xs = Array.from({ length: 22 }, (_, i) => 2.6 + i * 0.6);
  for (const side of [-1, 1]) {
    const line = scene.lanes[side < 0 ? 1 : 2];
    if (following && !(line?.length > 1)) continue;
    const y = following ? (x) => pointAt(line, x).y - pointAt(scene.path, x).y : () => side * HALF;
    for (const [half, k] of [[t.glowHalf, t.glowAlpha], [t.lightHalf, t.lightAlpha]]) {
      sheet(ui, scene, xs, (x) => [y(x) - half], (x) => [y(x) + half], ink, (x) => k * fresh * smooth((14.5 - x) / 9));
    }
  }
}
