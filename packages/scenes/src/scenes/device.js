import { TIRES_OK, driving } from './helpers.js';

const base = { group: '기기', clip: 'day', start: 14 };

const SET_SPEEDS = [80, 90, 100, 90];

/** 컴퓨팅 장치 상태. 다운로드 진행률은 12초부터 1초에 20%씩 오른다 */
const computeUnit = (seconds, step) => [
  { label: 'eGPU', state: 'loading' },
  { label: 'eGPU', state: 'active' },
  { label: 'eGPU', state: 'compile_pending' },
  { label: 'jetSON', state: 'active' },
  { label: `Jetson 업데이트 다운로드 중 ${Math.round(20 + (seconds - 12) * 20)}%`, state: 'loading' },
  { label: 'jetSON ERROR', state: 'error' },
][step];

export const deviceScenes = [
  {
    ...base,
    id: 'egpu',
    title: 'eGPU · Jetson 상태',
    end: 32,
    steps: [
      [0, 'eGPU 준비 중'],
      [3, 'eGPU 작동'],
      [6, 'eGPU REBOOT'],
      [9, 'jetSON 작동'],
      [12, 'Jetson 업데이트'],
      [15, 'jetSON ERROR'],
    ],
    look: '당근 아래(C4는 CPU 아래)에 글자와 점이 나옵니다. 꽉 찬 점은 작동, 빈 점은 대기, 일부만 찬 고리는 준비 중입니다',
    change: (frame, seconds, step) => ({
      ...driving(frame),
      alert: null,
      showTpms: 1,
      tpms: TIRES_OK,
      egpu: computeUnit(seconds, step),
    }),
  },
  {
    ...base,
    id: 'setsp',
    title: '설정속도 바뀜',
    end: 26,
    look: '설정속도가 바뀌는 순간 한 번만 밝아집니다. 끝에는 크루즈가 꺼집니다',
    change: (frame, seconds) => ({
      ...driving(frame),
      ...(seconds > 9.5 ? { engaged: false, state: 'disengaged', longActive: false } : {}),
      alert: null,
      setSpeedKph: SET_SPEEDS[Math.min(3, Math.floor(seconds / 2.5))],
    }),
  },
];
