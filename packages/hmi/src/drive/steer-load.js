/* 조향 힘을 얼마나 쓰고 있는지(-1 ~ 1). 레거시 C4 의 계산을 그대로 옮겼다 */
import { clamp, num } from '../core/number.js';

const GRAVITY = 9.81;
const FOLLOW = 1 / 3; // 20 Hz 한 프레임에 따라가는 비율

function target(frame, vehicle) {
  if (frame.lateralState !== 'angleState' || !Number.isFinite(frame.curvature) || !Number.isFinite(frame.desiredCurvature)) return -num(frame.torque);
  if (!frame.latActive) return 0;
  const v = num(frame.vEgoMps, num(frame.speedKph) / 3.6);
  const actual = frame.curvature * v * v;
  const missing = frame.desiredCurvature * v * v - actual;
  const roll = num(frame.roll) * GRAVITY * clamp((v - 5) / 10, 0, 1);
  const limit = num(vehicle?.maxLateralAccel, num(frame.maxLateralAccel, 3)) || 3;
  return clamp((actual - roll + missing) / limit, -1, 1);
}

export function steerLoad(ui) {
  const { memory, time } = ui;
  const goal = target(ui.frame, ui.options.vehicle);
  const m = memory.steerLoad;
  const steps = m ? Math.round((time - m.time) * 20) : -1;
  if (!m || steps < 0 || steps > 12) return (memory.steerLoad = { time, value: goal }).value;
  if (steps > 0) {
    m.value = goal + (m.value - goal) * Math.pow(1 - FOLLOW, steps);
    m.time = time;
  }
  return m.value;
}
