/* 설정속도. 값이 바뀌면 제자리에서 부드럽게 커졌다 가라앉으며 한 번 빛난다. 자리를 옮기지 않아 시선이 따라갈 것이 없다 */
import { motion } from '@carrot-hmi/tokens';
import { mixColor } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { change, changeAge } from '../core/motion.js';
import { clamp, mix } from '../core/number.js';
import { drawNumber, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const setSpeedMeta = {
  id: 'set-speed', name: '설정속도', group: 'drive', devices: ['c3', 'c4'], tokens: ['set-speed', 'speed-block'],
  summary: '당근이 맞추려는 속도. 운전 중이면 당근색, 개입하면 아이보리, 값이 없으면 -- 로 남습니다. 바뀌면 제자리에서 한 번 커졌다 가라앉습니다.',
};

const smooth = (u) => u * u * (3 - 2 * u);

/** 얼마나 커졌나(0~1). 커져 있을 때 값이 또 바뀌면 지금 크기에서 이어서 커진다 */
function swelling(ui, age) {
  const { memory } = ui;
  if (age === null) { delete memory.setSpeedSwell; return 0; }
  const m = memory.setSpeedSwell || { from: 0, k: 0, age: 0 };
  const from = age < m.age ? m.k : m.from;
  const k = age < motion.swell ? mix(from, 1, smooth(age / motion.swell)) : 1 - smooth(clamp((age - motion.swell) / motion.settle, 0, 1));
  memory.setSpeedSwell = { from, k, age };
  return k;
}

export function drawSetSpeed(ui) {
  const { ctx } = ui;
  const t = ui.tokens('set-speed');
  const { setSpeed: s } = layoutSpeedBlock(ui);
  const fresh = change(ui, 'setSpeed', s.known ? s.text : null);
  const swell = swelling(ui, changeAge(ui, 'setSpeed'));
  const lit = s.known && fresh > 0;
  if (lit) drawGlow(ctx, s.x + s.w / 2, s.y - s.size * 0.36, s.w * 0.5 + s.size * 0.9, s.size * 0.9, t.on, t.glowAlpha * fresh);
  // 왼쪽 아래를 붙잡고 위와 오른쪽으로만 커진다
  drawNumber(ui, s.text, s.x, s.y, { size: s.size * mix(1, t.swell, swell), weight: weight.value, color: lit ? mixColor(s.color, t.flash, fresh) : s.color });
}
