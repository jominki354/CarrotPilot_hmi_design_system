import { alpha } from '../core/color.js';
import { phase } from '../core/motion.js';
import { fillRounded } from '../core/shape.js';
import { driveColor } from '../core/state.js';
import { outlineColor } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const gapBarMeta = {
  id: 'gap-bar', name: '차간 막대', group: 'drive', devices: ['c3', 'c4'], tokens: ['gap-bar', 'speed-block'],
  summary: '차간 네 단계를 칸으로 보여줍니다. C3 는 위로 갈수록 멀고, C4 는 오른쪽으로 갈수록 멉니다.',
};

/** 가까운 단계부터 칸 네 개의 자리 */
function cells(gap, t) {
  if (!gap.vertical) return Array.from({ length: t.count }, (_, i) => ({ x: gap.x + i * (t.width + t.gap), y: gap.y, w: t.width, h: gap.h }));
  const space = gap.h * t.gapRatio;
  const h = (gap.h - space * (t.count - 1)) / t.count;
  return Array.from({ length: t.count }, (_, i) => ({ x: gap.x, y: gap.y + (t.count - 1 - i) * (h + space), w: gap.w, h }));
}

export function drawGapBar(ui) {
  const { ctx, frame } = ui;
  const t = ui.tokens('gap-bar');
  // 칸이 하나씩 차고 빠지도록 단계마다 따로 기억한다
  const levels = Array.from({ length: t.count }, (_, i) => phase(ui, `gap:${i}`, i < frame.gap).k);
  const { gap } = layoutSpeedBlock(ui);
  if (!gap) return;
  const color = driveColor(ui);
  const all = cells(gap, t);
  for (const c of all) fillRounded(ctx, c.x - t.grow, c.y - t.grow, c.w + t.grow * 2, c.h + t.grow * 2, t.radius + t.grow, outlineColor(ui, t.underAlpha));
  all.forEach((c, i) => {
    fillRounded(ctx, c.x, c.y, c.w, c.h, t.radius, alpha(t.empty, ui.night(t.emptyAlpha, t.nightEmptyAlpha)));
    if (levels[i] <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= levels[i];
    fillRounded(ctx, c.x, c.y, c.w, c.h, t.radius, color);
    ctx.restore();
  });
}
