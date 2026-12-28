/*
 * 설정속도. 값이 바뀌면 새 숫자가 제자리로 미끄러져 들어온다. 올리면 아래에서 위로, 내리면 위에서 아래로. 옆의 글자를 덮지 않는다.
 * 앞의 숫자는 바로 지우고 크기는 바꾸지 않는다. 기기가 글자를 새로 굽거나 자르지 않아도 되고 눈으로는 차이가 나지 않는다.
 */
import { motion } from '@carrot-hmi/tokens';
import { mixColor } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { change, changeAge, easeOut } from '../core/motion.js';
import { clamp } from '../core/number.js';
import { drawNumber, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const setSpeedMeta = {
  id: 'set-speed', name: '설정속도', group: 'drive', devices: ['c3', 'c4'], tokens: ['set-speed', 'speed-block'],
  summary: '당근이 맞추려는 속도. 운전 중이면 당근색, 개입하면 아이보리, 값이 없으면 -- 로 남습니다. 올리면 아래에서, 내리면 위에서 새 숫자가 들어옵니다.',
};

const HEAD_START = 50; // 바뀐 첫 프레임부터 새 숫자가 보이게(ms)
const TRAVEL = 0.3; // 미끄러져 오는 거리. 글자 크기 대비. 바로 위 속도 이유에 닿지 않는 만큼

/** 들어오는 방향. 1 이면 올렸다 */
function follow(ui, text) {
  const { memory } = ui;
  const before = memory['change:setSpeed']?.value ?? null;
  change(ui, 'setSpeed', text);
  if (before !== text) memory.setSpeedUp = before && text ? Math.sign(text - before) : 0;
  return memory.setSpeedUp ?? 0;
}

export function drawSetSpeed(ui) {
  const { ctx } = ui;
  const t = ui.tokens('set-speed');
  const { setSpeed: s } = layoutSpeedBlock(ui);
  const up = follow(ui, s.known ? s.text : null);
  const age = s.known ? changeAge(ui, 'setSpeed') : null;
  const cooled = age === null ? 1 : clamp(age / motion.settle, 0, 1);
  const lit = 1 - cooled * cooled * (3 - 2 * cooled);
  const { size } = s;
  if (lit > 0) drawGlow(ctx, s.x + s.w / 2, s.y - size * 0.36, s.w * 0.55 + size * 0.4, size * 0.8, t.on, t.glowAlpha * lit);
  const left = age === null || !up ? 0 : 1 - easeOut((age + HEAD_START) / motion.roll);
  drawNumber(ui, s.text, s.x, s.y + up * size * TRAVEL * left, { size, weight: weight.value, color: mixColor(s.color, t.flash, lit), snug: !ui.big });
}
