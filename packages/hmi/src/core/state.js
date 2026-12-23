/* 프레임 값에서 화면이 쓰는 상태를 정하는 곳. 같은 판단을 컴포넌트마다 따로 하지 않는다 */
import { num } from './number.js';

/** 전체 상태: waiting(시동 전) · off · engaged · override */
export function driveState(frame) {
  if (!frame.started) return 'waiting';
  if (frame.state === 'override' || (frame.steeringPressed && frame.engaged)) return 'override';
  return frame.engaged || frame.state === 'engaged' ? 'engaged' : 'off';
}
export const isDriving = (frame) => ['engaged', 'override'].includes(driveState(frame));

export const steerState = (frame) => (frame.steeringPressed ? 'override' : frame.latActive ? 'engaged' : 'off');
export function cruiseState(frame) {
  if (frame.state === 'override') return 'override';
  return frame.state === 'engaged' || (frame.engaged && frame.state !== 'disengaged') ? 'engaged' : 'off';
}

/** 당근이 운전 중이면 당근색, 운전자가 개입하면 아이보리, 꺼지면 흐리게 */
export function driveColor(ui) {
  const state = driveState(ui.frame);
  if (state === 'override') return ui.color.status.override;
  return state === 'engaged' ? ui.color.status.engaged : ui.color.text.dim;
}

/** 운전자가 개입해도 설정속도는 유효하므로 계속 보여준다 */
export const hasSetSpeed = (frame) => (frame.engaged || driveState(frame) === 'override') && frame.setSpeedKph != null;

export const hasLead = (frame) => !!frame.leadOne && frame.leadOne.status !== false && num(frame.leadOne.dRel, null) !== null;
export const isFullAlert = (frame) => !!frame.alert && frame.alert.size === 3;
export const alertColor = (ui, alert) => (alert.status === 2 ? ui.color.status.danger : alert.status === 1 ? ui.color.status.caution : ui.color.text.primary);

export function blindspotOn(frame, side) {
  const b = frame.blindspot?.[side];
  return !!(frame[`${side}Blindspot`] || b?.oem || b?.vision);
}
/** 차량 센서와 카메라가 함께 잡으면 위험, 하나만 잡으면 주의 */
export const blindspotColor = (ui, source) => (source.oem && source.vision ? ui.color.status.danger : ui.color.status.caution);

/** 제한속도: 단속 카메라가 있으면 그 속도, 없으면 도로 제한속도 */
export function speedLimit(frame) {
  const s = frame.speedLimit || {};
  const camera = s.camKph > 0 && s.signType !== 22;
  return { camera, value: camera ? Math.round(s.camKph) : s.roadKph > 0 ? Math.round(s.roadKph) : 0 };
}

export function trafficSignal(frame) {
  const signal = [frame.trafficState, frame.trafficStateCarrot].find((v) => v === 1 || v === 2) || 0;
  const paused = !!frame.signalDetectionPaused;
  const assist = frame.signalAssist || null;
  return paused || signal || assist ? { paused, signal, assist } : null;
}

export const hasTurnGuide = (frame) => !!frame.tbt;
export const showsTirePressure = (frame) => !!frame.tpms && num(frame.showTpms) > 0;

/**
 * 순간순간 흔들리는 조건을 붙잡아 둔다: on 조건에서 켜지고 off 조건에서만 꺼진다.
 */
export function hysteresis(memory, key, on, off) {
  if (on) memory[key] = true;
  else if (off) memory[key] = false;
  return !!memory[key];
}
