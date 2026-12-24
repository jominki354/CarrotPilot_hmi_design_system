/* 설정속도. 값이 바뀌면 가운데에 크게 떴다가 제자리로 날아가 한 번 빛난다 */
import { motion } from '@carrot-hmi/tokens';
import { mixColor } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { change, changeAge } from '../core/motion.js';
import { clamp, mix } from '../core/number.js';
import { drawNumber, measureNumber, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const setSpeedMeta = {
  id: 'set-speed', name: '설정속도', group: 'drive', devices: ['c3', 'c4'], tokens: ['set-speed', 'speed-block'],
  summary: '당근이 맞추려는 속도. 운전 중이면 당근색, 개입하면 아이보리, 값이 없으면 -- 로 남습니다. 바뀌면 가운데에 크게 떴다가 제자리로 갑니다.',
};

/** 가운데(0)에서 제자리(1)까지 얼마나 왔는지. 화면이 바뀌는 간격에 맞춰 몇 칸으로 나눈다 */
function flown(age) {
  const steps = motion.fly / motion.step;
  const u = Math.floor(clamp((age - motion.rest) / motion.fly, 0, 1) * steps + 1e-6) / steps;
  return u * u * (3 - 2 * u);
}

function drawFlight(ui, s, k, t) {
  const size = Math.round(mix(t.flySize, s.size, k));
  const x = (ui.screen.width - measureNumber(ui.ctx, s.text, t.flySize, weight.value)) / 2;
  drawNumber(ui, s.text, mix(x, s.x, k), mix(t.flyY, s.y, k), { size, weight: weight.value, color: s.color });
}

export function drawSetSpeed(ui) {
  const { ctx } = ui;
  const t = ui.tokens('set-speed');
  const { setSpeed: s } = layoutSpeedBlock(ui);
  change(ui, 'setSpeed', s.known ? s.text : null);
  const age = changeAge(ui, 'setSpeed');
  // 경고가 떠 있으면 가운데를 쓰지 않고 바로 제자리에서 빛난다
  const landing = ui.frame.alert ? 0 : motion.rest + motion.fly;
  const fresh = age === null || age < landing ? 0 : clamp(1 - (age - landing) / (motion.change - landing), 0, 1) ** 1.5;
  const lit = s.known && fresh > 0;
  if (lit) drawGlow(ctx, s.x + s.w / 2, s.y - s.size * 0.36, s.w * 0.5 + s.size * 0.9, s.size * 0.9, t.on, t.glowAlpha * fresh);
  drawNumber(ui, s.text, s.x, s.y, { size: s.size, weight: weight.value, color: lit ? mixColor(s.color, t.flash, fresh) : s.color });
  if (s.known && age !== null && age < landing) drawFlight(ui, s, flown(age), t);
}
