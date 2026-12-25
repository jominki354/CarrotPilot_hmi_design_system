/* 설정속도. 값이 바뀌면 새 숫자가 제자리에서 굴러 들어온다. 올리면 아래에서 위로, 내리면 위에서 아래로. 옆의 글자를 덮지 않는다 */
import { motion } from '@carrot-hmi/tokens';
import { mixColor } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { change, changeAge, easeOut } from '../core/motion.js';
import { clamp, mix } from '../core/number.js';
import { drawNumber, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const setSpeedMeta = {
  id: 'set-speed', name: '설정속도', group: 'drive', devices: ['c3', 'c4'], tokens: ['set-speed', 'speed-block'],
  summary: '당근이 맞추려는 속도. 운전 중이면 당근색, 개입하면 아이보리, 값이 없으면 -- 로 남습니다. 올리면 아래에서, 내리면 위에서 새 숫자가 굴러 들어옵니다.',
};

const HEAD_START = 50; // 바뀐 첫 프레임부터 새 숫자가 보이게(ms)
const ROOM = { above: 0.84, below: 0.2 }; // 숫자가 구르는 창. 글자 크기 대비
const LEVELS = 4; // 커지는 크기의 단계. 기기는 크기마다 글자를 새로 굽는다

/** 앞의 숫자와 구르는 방향(1 이면 올렸다) */
function follow(ui, text) {
  const { memory } = ui;
  const before = memory['change:setSpeed']?.value ?? null;
  change(ui, 'setSpeed', text);
  if (before !== text) memory.setSpeedRoll = { from: before, up: before && text ? Math.sign(text - before) : 0 };
  return memory.setSpeedRoll;
}

export function drawSetSpeed(ui) {
  const { ctx } = ui;
  const t = ui.tokens('set-speed');
  const { setSpeed: s } = layoutSpeedBlock(ui);
  const roll = follow(ui, s.known ? s.text : null);
  const age = s.known ? changeAge(ui, 'setSpeed') : null;
  const cooled = age === null ? 1 : clamp(age / motion.settle, 0, 1);
  const lit = 1 - cooled * cooled * (3 - 2 * cooled);
  // 왼쪽 아래를 붙잡고 조금만 커졌다 가라앉는다
  const grown = mix(1, t.swell, Math.round(lit * LEVELS) / LEVELS);
  const [w, size] = [s.w * grown, s.size * grown];
  if (lit > 0) drawGlow(ctx, s.x + w / 2, s.y - size * 0.36, w * 0.6 + size * 0.6, size * 0.95, t.on, t.glowAlpha * lit);
  const color = mixColor(s.color, t.flash, lit);
  const draw = (text, y, seen = 1) => drawNumber(ui, text, s.x, y, { size, weight: weight.value, color, alpha: seen });
  const moved = age === null || !roll?.up ? 1 : easeOut((age + HEAD_START) / motion.roll);
  if (moved >= 1) { draw(s.text, s.y); return; }
  ctx.save();
  ctx.beginPath();
  ctx.rect(s.x - size, s.y - size * ROOM.above, w + size * 2, size * (ROOM.above + ROOM.below));
  ctx.clip();
  draw(roll.from, s.y - roll.up * size * moved, 1 - moved);
  draw(s.text, s.y + roll.up * size * (1 - moved));
  ctx.restore();
}
