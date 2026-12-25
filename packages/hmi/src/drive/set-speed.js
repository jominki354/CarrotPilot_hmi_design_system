/* 설정속도. 값이 바뀌면 제자리에서 부드럽게 커져 잠깐 머물다 가라앉는다. 그동안 밝은 글자 뒤에서 빛난다. 자리를 옮기지 않아 시선이 따라갈 것이 없다 */
import { motion } from '@carrot-hmi/tokens';
import { mixColor } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { change, changeAge } from '../core/motion.js';
import { clamp, mix } from '../core/number.js';
import { drawNumber, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const setSpeedMeta = {
  id: 'set-speed', name: '설정속도', group: 'drive', devices: ['c3', 'c4'], tokens: ['set-speed', 'speed-block'],
  summary: '당근이 맞추려는 속도. 운전 중이면 당근색, 개입하면 아이보리, 값이 없으면 -- 로 남습니다. 바뀌면 제자리에서 커져 잠깐 머물다 가라앉습니다.',
};

const smooth = (u) => u * u * (3 - 2 * u);

/** 얼마나 커졌나(0~1). 커져 있을 때 값이 또 바뀌면 지금 크기에서 이어서 커진다 */
function swelling(ui, age) {
  const { memory } = ui;
  if (age === null) { delete memory.setSpeedSwell; return 0; }
  const m = memory.setSpeedSwell || { from: 0, k: 0, age: 0 };
  const from = age < m.age ? m.k : m.from;
  const k = age < motion.swell ? mix(from, 1, smooth(age / motion.swell)) : 1 - smooth(clamp((age - motion.swell - motion.linger) / motion.settle, 0, 1));
  memory.setSpeedSwell = { from, k, age };
  return k;
}

export function drawSetSpeed(ui) {
  const { ctx } = ui;
  const t = ui.tokens('set-speed');
  const { setSpeed: s } = layoutSpeedBlock(ui);
  change(ui, 'setSpeed', s.known ? s.text : null);
  const swell = s.known ? swelling(ui, changeAge(ui, 'setSpeed')) : 0;
  // 왼쪽 아래를 붙잡고 위와 오른쪽으로만 커진다
  const grown = mix(1, t.swell, swell);
  const [w, size] = [s.w * grown, s.size * grown];
  if (swell > 0) drawGlow(ctx, s.x + w / 2, s.y - size * 0.36, w * 0.6 + size * 0.8, size * 1.05, t.on, t.glowAlpha * swell);
  drawNumber(ui, s.text, s.x, s.y, { size, weight: weight.value, color: mixColor(s.color, t.flash, swell) });
}
