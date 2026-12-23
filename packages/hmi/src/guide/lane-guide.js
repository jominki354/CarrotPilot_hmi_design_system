import { alpha } from '../core/color.js';
import { fadeIn } from '../core/motion.js';
import { fillRounded } from '../core/shape.js';
import { layoutLaneDock } from '../layout/lane-dock.js';
import { drawLaneArrow } from './lane-arrow.js';

export const laneGuideMeta = {
  id: 'lane-guide', name: '차로 안내', group: 'guide', devices: ['c3'], tokens: ['lane-guide'],
  summary: '어느 차로로 가야 하는지 화살표 칸으로. 가야 할 차로만 밝은 바탕으로 뒤집습니다.',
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

export function drawLaneGuide(ui) {
  const { ctx, frame } = ui;
  const t = ui.tokens('lane-guide');
  fadeIn(ui, 'laneGuide', layoutLaneDock(ui).count ? frame.laneInfo : null, (info) => {
    const dock = layoutLaneDock(ui, info);
    const left = (ui.screen.width - dock.width) / 2;
    const top = dock.centerY - t.height / 2;
    const gap = dock.step > 90 ? t.gap : t.gapTight;
    const w = dock.step - gap;
    for (let i = 0; i < dock.count; i++) {
      const cell = laneCell(info, i);
      const x = left + i * dock.step + gap / 2;
      if (cell.picked) {
        fillRounded(ctx, x - t.border, top - t.border, w + t.border * 2, t.height + t.border * 2, t.radius + t.border, alpha(t.outline, t.outlineAlpha));
        fillRounded(ctx, x, top, w, t.height, t.radius, ui.ink(t.pick));
      } else {
        fillRounded(ctx, x, top, w, t.height, t.radius, alpha(t.cell, t.cellAlpha));
      }
      drawLaneArrow(ctx, cell.code, x + w / 2, dock.centerY, Math.min(t.height * t.arrow, dock.step * 1.02), cell.picked ? t.pickInk : cell.available ? ui.ink(t.open) : t.closed);
    }
  });
}
