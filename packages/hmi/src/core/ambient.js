/*
 * 밖의 밝기. frame.light 두 값으로 얼마나 눈부신지(glare)와 어두운지(dark)를 0~1 로 정한다.
 *   sky       도로 카메라 영상 위쪽의 평균 밝기 0~1. 위쪽 글자 뒤가 실제로 얼마나 하얀지 말해 준다
 *   exposure  광각 카메라 exposureValPercent 0~100. 기기가 화면 밝기를 정할 때 쓰는 값과 같다
 * 값이 없으면 둘 다 0 이고 기본 화면 그대로다.
 * 색은 뒤집지 않고 진하기만 천천히 바꾼다. 작은 변화는 무시해 글자가 숨 쉬듯 변하지 않게 한다.
 */
import { ambient, motion } from '@carrot-hmi/tokens';
import { lift } from './color.js';
import { clamp, num } from './number.js';

const share = (value, { from, to }) => clamp((value - from) / (to - from), 0, 1);
const settled = (next, before) => (next === 0 || next === 1 || Math.abs(next - before) > ambient.hold ? next : before);

export function readAmbient(frame, memory, time) {
  const { light } = frame;
  const goal = light
    ? { glare: share(num(light.sky), ambient.glare), dark: share(num(light.exposure), ambient.dark) }
    : { glare: 0, dark: 0 };
  const m = memory.ambient;
  const dt = m ? (time - m.time) * 1000 : -1;
  if (dt < 0 || dt > motion.gap) memory.ambient = { time, goal, ...goal };
  else {
    const step = 1 - Math.exp(-dt / ambient.settle);
    m.goal = { glare: settled(goal.glare, m.goal.glare), dark: settled(goal.dark, m.goal.dark) };
    m.glare += (m.goal.glare - m.glare) * step;
    m.dark += (m.goal.dark - m.dark) * step;
    m.time = time;
  }
  const { glare, dark } = memory.ambient;
  return { glare, dark };
}

/** 밤에는 기기가 화면을 크게 어둡게 하므로 흐린 회색을 끌어올린다. 밝은 글자와 상태색은 그대로다 */
export const nightInk = (dark) => (color) => (dark > 0 ? lift(color, ambient.lift * dark) : color);
