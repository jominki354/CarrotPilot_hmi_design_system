import { mixColor } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { change } from '../core/motion.js';
import { drawNumber, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const setSpeedMeta = {
  id: 'set-speed', name: '설정속도', group: 'drive', devices: ['c3', 'c4'], tokens: ['set-speed', 'speed-block'],
  summary: '당근이 맞추려는 속도. 운전 중이면 당근색, 개입하면 아이보리, 값이 없으면 -- 로 남습니다.',
};

export function drawSetSpeed(ui) {
  const { ctx } = ui;
  const t = ui.tokens('set-speed');
  const { setSpeed: s } = layoutSpeedBlock(ui);
  const fresh = change(ui, 'setSpeed', s.known ? s.text : null);
  const lit = s.known && fresh > 0;
  if (lit) drawGlow(ctx, s.x + s.w / 2, s.y - s.size * 0.36, s.w * 0.5 + s.size * 0.9, s.size * 0.9, t.on, t.glowAlpha * fresh);
  drawNumber(ui, s.text, s.x, s.y, { size: s.size, weight: weight.value, color: lit ? mixColor(s.color, t.flash, fresh) : s.color });
}
