/*
 * 움직임. 값은 motion 토큰 한 곳에만 있고 컴포넌트는 아래 함수만 쓴다.
 *   phase  켜짐·꺼짐 한 벌. k = 지금 얼마나 보이나(0~1), p = 흐름이 어디까지 갔나(0~1, 끝나면 null)
 *   stay   사라진 뒤에도 마지막 값을 잠깐 들고 있다가 놓아준다
 *   change 값이 바뀐 순간 1 에서 0 으로 식는다
 *   fadeIn stay 로 한 덩어리를 그린다
 * 지키는 것: 한 번 움직이고 멈춘다(반복은 방향지시등, 앞차 둘레의 옅은 빛, 끼어들기 길을 흐르는 빛뿐) · 정보는 첫 프레임부터 읽힌다 ·
 *           화면을 건너뛰면 바로 끝 상태가 된다 · 전체 화면 경고 중에는 흐름을 쓰지 않는다
 */
import { motion } from '@carrot-hmi/tokens';
import { clamp } from './number.js';

export const easeOut = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
export const easeIn = (u) => Math.pow(clamp(u, 0, 1), 2);
const jumped = (dt) => dt < -0.02 || dt > motion.gap / 1000;

export function phase(ui, key, on) {
  const { memory, time } = ui;
  const lit = !!on;
  const id = `phase:${key}`;
  let m = memory[id];
  if (!m || jumped(time - m.time)) m = memory[id] = { time, on: lit, at: -99, from: lit ? 1 : 0, k: lit ? 1 : 0 };
  if (m.on !== lit) { m.on = lit; m.at = time; m.from = m.k; }
  m.time = time;
  const age = (time - m.at) * 1000;
  const u = age / (lit ? motion.show : motion.hide);
  m.k = m.from + ((lit ? 1 : 0) - m.from) * (lit ? easeOut(u) : clamp(u, 0, 1));
  const run = age / (lit ? motion.on : motion.off);
  return { on: lit, k: m.k, p: !ui.calm && run >= 0 && run < 1 ? run : null };
}

export function stay(ui, key, data) {
  const state = phase(ui, key, data != null && data !== false);
  const id = `stay:${key}`;
  if (state.on) ui.memory[id] = data;
  else if (state.k < 0.01) return null;
  return { ...state, data: ui.memory[id] };
}

export function change(ui, key, value) {
  const { memory, time } = ui;
  const id = `change:${key}`;
  const m = memory[id];
  if (!m || jumped(time - m.time)) { memory[id] = { value, time, at: -99 }; return 0; }
  if (m.value !== value) { m.value = value; m.at = value == null ? -99 : time; }
  m.time = time;
  return ui.calm ? 0 : Math.pow(clamp(1 - ((time - m.at) * 1000) / motion.change, 0, 1), 1.5);
}

/** change 로 지켜보는 값이 마지막으로 바뀐 뒤 지난 시간(ms). 바뀐 적이 없으면 null */
export function changeAge(ui, key) {
  const m = ui.memory[`change:${key}`];
  return !m || m.at < 0 || ui.calm ? null : (ui.time - m.at) * 1000;
}

/** 나타날 때는 첫 프레임부터 읽히게, 사라질 때는 스르르 */
export const presence = (state) => (state.on ? Math.max(motion.floor, state.k) : state.k);

export function fadeIn(ui, key, data, draw) {
  const state = stay(ui, key, data);
  if (!state) return;
  ui.ctx.save();
  ui.ctx.globalAlpha *= presence(state);
  draw(state.data, state);
  ui.ctx.restore();
}

/** 켜지면 바로, 꺼진 것은 hold 초 이어져야 받아들이고, fade 초에 걸쳐 0 과 1 사이를 오간다. 지금 켜진 정도를 준다 */
export function lingering(ui, key, on, hold, fade) {
  const { memory, time } = ui;
  const id = `linger:${key}`;
  const m = memory[id];
  const dt = m ? time - m.time : 9;
  const fresh = !m || jumped(dt);
  const last = on || fresh ? (on ? time : -99) : m.last;
  const k = fresh ? (on ? 1 : 0) : clamp(m.k + ((time - last <= hold ? 1 : -1) * Math.max(0, dt)) / fade, 0, 1);
  memory[id] = { time, last, k };
  return k * k * (3 - 2 * k);
}

/** 매 프레임 떨리는 값을 정해진 간격으로만 바꾼다 */
export function holdValue(ui, key, value, interval, jump) {
  const { memory, time } = ui;
  const m = memory[key];
  const dt = m ? time - m.time : 9;
  if (!m || dt < 0 || dt >= interval || Math.abs(value - m.value) > jump) memory[key] = { time, value };
  return memory[key].value;
}

/**
 * 켜졌다 꺼졌다 하는 상태를 굳힌다. 새 값은 wait(값) 초 동안 이어져야 받아들이고, 받아들인 뒤에는 fade 초에 걸쳐 바뀐다.
 * 돌려주는 k 는 새 값이 얼마나 나왔는지. from 이 물러나는 값이다.
 */
export function settled(ui, key, value, wait, fade = 0.25) {
  const { memory, time } = ui; const id = `settled:${key}`; const m = memory[id]; const dt = m ? time - m.time : 9;
  if (!m || jumped(dt)) return (memory[id] = { value, from: value, k: 1, want: value, run: 0, time });
  m.time = time; m.k = Math.min(1, m.k + Math.max(0, dt) / fade);
  m.run = value === m.want ? m.run + Math.max(0, dt) : 0; m.want = value;
  if (value !== m.value && m.run >= wait(value, m.value) - 1e-6) Object.assign(m, { from: m.value, value, k: 0 });
  return m;
}
