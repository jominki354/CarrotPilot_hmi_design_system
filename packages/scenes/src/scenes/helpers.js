/*
 * 장면은 기록된 프레임 위에 바꿀 값만 돌려준다. 원래 프레임은 고치지 않는다.
 *   change(frame, seconds, step, travelled) → 바꿀 값
 *   seconds = 장면 시작부터 지난 시간, step = 지금 단계 번호, travelled = 클립 처음부터 달린 거리(m)
 */

/** 크루즈와 조향이 모두 켜진 상태 */
export const driving = (frame) => ({
  started: true,
  engaged: true,
  state: 'engaged',
  latActive: true,
  longActive: true,
  steeringPressed: false,
  setSpeedKph: frame.setSpeedKph ?? 80,
});

export const CRUISE_OFF = {
  engaged: false,
  state: 'disengaged',
  longActive: false,
  setSpeedKph: null,
};

export const NO_OVERRIDE = { active: false, speedKph: null, label: '', colorMode: 0 };

/** 설정속도를 낮추는 이유. 2 = 감속 색 */
export const slowDown = (label, speedKph) => ({ active: true, speedKph, label, colorMode: 2 });

export const TIRES_OK = { fl: 36, fr: 35, rl: 34, rr: 35 };

/** 5개 차로 가운데 오른쪽 끝 차로로 가라는 안내 */
export const RIGHT_LANE_GUIDE = {
  count: 5,
  total: 5,
  turnInfo: [2, 8, 8, 8, 16],
  available: [0, 8, 8, 8, 16],
  etcInfo: [0, 0, 0, 0, 128],
};

export const wave = (seconds, period) => Math.sin((seconds * 2 * Math.PI) / period);
