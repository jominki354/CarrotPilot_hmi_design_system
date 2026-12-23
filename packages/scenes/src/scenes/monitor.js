import { TIRES_OK, driving } from './helpers.js';

const base = { group: 'DM·경고', clip: 'day', start: 14, end: 30 };

const DM_STATES = ['searching', 'tracking', 'wheel', 'warning'];

const ALERTS = [
  {
    size: 1,
    status: 0,
    visual: 0,
    text1: '타이어 공기압 및 기기 온도를 확인하세요',
    text2: '',
    type: 'info',
  },
  {
    size: 2,
    status: 1,
    visual: 0,
    text1: '사각지대에 차량이 감지되었습니다',
    text2: '차선 변경이 일시 보류됩니다',
    type: 'laneChangeBlocked',
  },
  {
    size: 3,
    status: 2,
    visual: 1,
    text1: '핸들을 즉시 잡으세요',
    text2: '조향 제어 한계를 초과했습니다',
    type: 'steerRequired',
  },
];

export const monitorScenes = [
  {
    ...base,
    id: 'dm',
    title: 'DM 네 가지 상태',
    steps: [[0, '얼굴 찾는 중'], [4, '정상'], [8, '핸들 잡기'], [12, '경고']],
    look: '얼굴을 찾는 동안 눈동자가 움직이고, 정상이면 가운데에 있습니다',
    change: (frame, seconds, step) => ({
      ...driving(frame),
      alert: null,
      dm: { ...frame.dm, state: DM_STATES[step] },
    }),
  },
  {
    ...base,
    id: 'alert',
    title: '경고 세 단계',
    end: 26,
    steps: [[0, '작은 안내'], [4, '중간 경고'], [8, '즉시 핸들']],
    look: '카메라를 가리지 않고 단계가 구분되는지 봅니다',
    change: (frame, seconds, step) => ({ ...driving(frame), alert: ALERTS[step] }),
  },
  {
    ...base,
    id: 'device',
    title: '기기·공기압 정상 → 경고',
    end: 24,
    steps: [[0, '정상'], [5, '경고']],
    look: '값이 바뀌어도 옆 글자가 밀리지 않는지 봅니다',
    change: (frame, seconds, step) => ({
      ...driving(frame),
      showTpms: 1,
      showDeviceState: 1,
      ...(step === 0 ? {
        tpms: TIRES_OK,
        device: { cpuTempC: 58, memoryPct: 9, freeSpacePct: 62, voltage: 13.9 + 0.1 * Math.sin(seconds * 5) },
      } : {
        tpms: { fl: 27, fr: 35, rl: 34, rr: 28 },
        device: { cpuTempC: 86, memoryPct: 89, freeSpacePct: 8, voltage: 11.4 },
      }),
    }),
  },
];
