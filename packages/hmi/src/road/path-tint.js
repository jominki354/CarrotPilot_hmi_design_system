import { mixColor } from '../core/color.js';
import { easeOut } from '../core/motion.js';
import { clamp, mix, num } from '../core/number.js';
import { smooth } from '../core/road-paint.js';
import { driveState } from '../core/state.js';
import { motion } from '@carrot-hmi/tokens';

/*
 * 길에 드는 색이 어디까지 왔나.
 *   own     당근색이 내 차에서부터 찬 정도 0~1. 운전자가 개입하면 앞에서부터 물러나고 놓으면 다시 차오른다
 *   rising  다시 차오르는 중
 *   red     곧 줄일 속도만큼 길 끝에서 내 차 쪽으로 내려온 붉은색의 몫 0~1
 */
export function followTint(ui) {
  const { frame, memory, time } = ui;
  const t = ui.tokens('path');
  const state = driveState(frame);
  const held = state === 'override';
  let m = memory.pathTint;
  const dt = m ? time - m.time : -1;
  if (dt < -0.02 || dt > motion.gap / 1000) m = null;
  const step = m ? Math.max(0, dt) : 0;

  // 핸들을 잠깐 스친 것으로는 길 색을 바꾸지 않는다
  const touch = held && m ? m.touch + step : 0;
  const taken = held && (!m || m.taken || frame.state === 'override' || touch >= t.retakeTouch / 1000 - 1e-3);
  const own = m ? clamp(m.own + (step * 1000) / (taken ? -t.retakeDrain : t.retakeFill), 0, 1) : taken ? 0 : 1;

  const drop = state === 'engaged' ? num(frame.slowdownKph) : 0;
  let lit = m ? m.lit : drop > t.slowOn;
  const run = m && (lit ? drop < t.slowOff : drop > t.slowOn) ? m.run + step : 0;
  if (run >= (lit ? t.slowHold : t.slowWait) / 1000 - 1e-3) lit = !lit;
  const goal = lit ? mix(t.slowLeast, t.slowMost, clamp((drop - t.slowOn) / (t.slowFull - t.slowOn), 0, 1)) : 0;
  const last = m ? m.red : goal;
  const red = mix(last, goal, 1 - Math.exp((-step * 1000) / (goal > last ? t.slowRise : t.slowFall)));

  memory.pathTint = { time, touch, taken, own, lit, run, red: red < 0.004 ? 0 : red };
  return { own, rising: state === 'engaged' && own < 1, red: memory.pathTint.red };
}

/** 길의 화면 높이 u(가까운 쪽 0, 먼 쪽 1)에서의 색과 채움. base 와 held 는 당근이 몰 때와 운전자가 개입했을 때다 */
export function tintAt({ own, red }, t, u, base, held) {
  const mine = smooth((easeOut(own) * (1 + t.retakeSoft) - u) / t.retakeSoft);
  const slow = red > 0 ? smooth((u - 1 + red * (1 + t.slowSoft)) / t.slowSoft) : 0;
  const fill = mix(held.fill(u), base.fill(u), mine);
  return {
    color: mixColor(mixColor(held.color, base.color, mine), t.brake, slow),
    fill: mix(fill, Math.max(fill, mix(t.slowNear, t.slowFar, u)), slow),
  };
}
