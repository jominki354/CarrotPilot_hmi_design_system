import { drawGlow } from '../core/glow.js';
import { easeOut, phase } from '../core/motion.js';
import { motion } from '@carrot-hmi/tokens';
import { cruiseState, steerState } from '../core/state.js';

export const stateGlowMeta = {
  id: 'state-glow', name: '조향·크루즈 빛', group: 'drive', devices: ['c3'], tokens: ['state-glow'],
  summary: '위 가장자리는 조향, 아래 가장자리는 크루즈. 켜져 있는 동안 당근색으로 빛납니다.',
};

/** 당근색과 아이보리의 밝기를 따로 따라가게 해 상태가 바뀔 때 섞이며 넘어간다 */
function levels(ui, key, state, t) {
  const { memory, time } = ui;
  const goal = { on: state === 'engaged' ? 1 : 0, override: state === 'override' ? 1 : 0 };
  const m = memory[key];
  const dt = m ? time - m.time : 9;
  if (!m || dt < -0.02 || dt > motion.gap / 1000) return (memory[key] = { time, last: state, ...goal });
  const follow = (v, to) => v + (to - v) * (1 - Math.exp(-Math.max(0, dt) / ((to > v ? t.rise : t.fall) / 1000)));
  m.on = follow(m.on, goal.on);
  m.override = follow(m.override, goal.override);
  m.time = time;
  if (state !== 'off') m.last = state;
  return m;
}

export function drawStateGlow(ui) {
  const { ctx, frame, screen: { width, height } } = ui;
  const t = ui.tokens('state-glow');
  const center = width / 2;
  for (const [key, y, state] of [['steer', 0, steerState(frame)], ['cruise', height, cruiseState(frame)]]) {
    const m = levels(ui, `glow:${key}`, state, t);
    const flow = phase(ui, key, state !== 'off');
    const wide = flow.p === null ? 1 : flow.on ? 0.22 + 0.78 * easeOut(flow.p) : 1 - 0.72 * easeOut(flow.p);
    for (const [color, level] of [[t.on, m.on], [t.override, m.override * t.overrideStrength]]) {
      if (level < 0.01) continue;
      drawGlow(ctx, center, y, width * t.wideX * wide, t.wideY, color, t.wideAlpha * level);
      drawGlow(ctx, center, y, width * t.rimX * wide, t.rimY, color, t.rimAlpha * level);
    }
    if (flow.p === null) continue;
    // 켜지면 빛이 가운데에서 양쪽으로 한 번 퍼지고, 꺼지면 가운데로 모이며 사라진다
    const u = flow.on ? easeOut(flow.p) : 1 - easeOut(flow.p);
    const strength = Math.sin(Math.PI * Math.min(1, flow.p * 0.92 + 0.08));
    const color = m.last === 'override' ? t.override : flow.on ? t.sweep : t.on;
    for (const side of [-1, 1]) {
      const x = center + side * u * width * t.travel;
      drawGlow(ctx, x, y, t.sweepX, t.sweepY, color, t.sweepAlpha * strength);
      drawGlow(ctx, x, y, t.coreX, t.coreY, t.core, t.coreAlpha * strength);
    }
  }
}
