import { alpha, mixColor } from '../core/color.js';
import { drawLaid } from '../core/lay.js';
import { fadeIn } from '../core/motion.js';
import { linearFade } from '../core/shape.js';
import { layoutLaneDock } from '../layout/lane-dock.js';
import { drawLaneArrow } from './lane-arrow.js';

export const laneGuideMeta = {
  id: 'lane-guide', name: '차로 안내', group: 'guide', devices: ['c3'], tokens: ['lane-guide'],
  summary: '어느 차로로 가야 하는지 길 위에 누운 차선과 화살표로. 가야 할 차로만 로드패스 색으로 물듭니다.',
};

const ALL = 0x3f;
const PICKED = 0x80;
/** 차로 한 칸: 갈 수 있는지, 안내가 고른 차로인지 */
function laneCell(info, index) {
  const code = info.turnInfo[index];
  const open = info.available[index] ?? 0;
  const known = (v) => typeof v === 'number' && v > 0 && v <= ALL;
  const available = known(code) && known(open) && (open & ~code) === 0;
  return { code, available, picked: available && ((info.etcInfo[index] ?? 0) & PICKED) !== 0 };
}

/** ink 는 지금 길 색, shift 는 길을 따라 옆으로 옮길 px */
export function drawLaneGuide(ui, ink, shift = 0) {
  const t = ui.tokens('lane-guide');
  fadeIn(ui, 'laneGuide', layoutLaneDock(ui).count ? ui.frame.laneInfo : null, (info) => {
    const { count, step } = layoutLaneDock(ui, info);
    const [width, height] = [Math.ceil(count * step + 60), t.depth];
    const left = (width - count * step) / 2;
    const place = { middle: ui.screen.width / 2 + shift, top: ui.screen.height - t.height, tall: t.flat, far: t.far, near: t.near };
    drawLaid(ui, 'lane-guide', [width, height], place, (ctx) => {
      const down = (a, b) => linearFade(ctx, 0, 0, 0, height, [[0, a], [1, b]]);
      const bar = (x, w, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, t.inset, w, height - t.inset * 2); };
      for (let i = 0; i <= count; i++) {
        const x = left + i * step;
        bar(x - 3.5, 7, alpha(t.under, t.underAlpha));
        bar(x - 1.5, 3, down(alpha(t.ink, t.lineFar), alpha(t.ink, t.lineNear)));
      }
      for (let i = 0; i < count; i++) {
        const cell = laneCell(info, i);
        const x = left + i * step;
        if (cell.picked) {
          bar(x, step, down(alpha(ink, t.pickFar), alpha(ink, t.pickNear)));
          for (const edge of [x, x + step]) bar(edge - 3, 6, mixColor(ink, t.ink, t.pickEdge));
        }
        const tall = Math.min(cell.picked ? t.arrowPicked : t.arrow, step * 1.02);
        drawLaneArrow(ctx, cell.code, x + step / 2 + 1, height / 2 + 3, tall + 6, alpha(t.under, t.shadeAlpha));
        drawLaneArrow(ctx, cell.code, x + step / 2, height / 2, tall, alpha(t.ink, cell.picked ? 1 : cell.available ? t.openAlpha : t.closedAlpha));
      }
    });
  });
}
