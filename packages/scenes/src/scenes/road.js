import { CRUISE_OFF, driving, slowDown, wave } from './helpers.js';

const base = { group: '길', clip: 'day', start: 14, end: 30 };

export const roadScenes = [
  {
    ...base,
    id: 'onoff',
    title: '크루즈 · 조향 켜고 끄기',
    steps: [
      [0, '모두 꺼짐'],
      [2, '크루즈 켜짐 · 아래'],
      [5, '조향도 켜짐 · 위'],
      [9, '운전자 개입'],
      [11.5, '다시 켜짐'],
      [13.5, '조향만'],
    ],
    look: '아래 빛은 크루즈, 위 빛은 조향입니다. 켜지면 가운데에서 양끝으로 흐르고, 꺼지면 양끝에서 가운데로 모입니다. 길도 앞으로 물들고 뒤로 빠집니다',
    change: (frame, seconds, step) => ({
      ...driving(frame),
      ...(step === 0 || step === 5 ? CRUISE_OFF : {}),
      ...(step === 3 ? { state: 'override', steeringPressed: true } : {}),
      latActive: step >= 2,
    }),
  },
  {
    ...base,
    id: 'fast',
    title: '세 자리 속도 · 96 ↔ 128',
    look: '100을 넘나들어도 차간 막대와 설정속도가 튀지 않고 서로 겹치지 않는지 봅니다',
    change: (frame, seconds) => ({
      ...driving(frame),
      speedKph: 112 - 16 * Math.cos((seconds * Math.PI) / 5),
      setSpeedKph: seconds < 8 ? 110 : 130,
      curveSpeedKph: null,
      speedLimit: { roadKph: 100, camKph: 0, signType: 0 },
      override: slowDown('vturn', 104),
    }),
  },
  {
    ...base,
    id: 'lane',
    title: 'laneless ↔ lanemode',
    clip: 'night',
    start: 1,
    end: 13,
    steps: [[0, 'laneless'], [6, 'lanemode']],
    look: 'lanemode 에서는 양쪽 차선까지 색이 닿습니다',
    change: (frame, seconds, step) => ({ ...driving(frame), activeLaneLine: step === 1 }),
  },
  {
    ...base,
    id: 'tire',
    title: '타이어 궤적 · 쏠림',
    end: 26,
    look: '옅은 바퀴 자국 두 줄이 나옵니다. 차선에 가까워진 쪽만 색이 들어옵니다',
    change: (frame, seconds) => {
      const shift = 0.46 * wave(seconds, 12);
      return {
        ...driving(frame),
        tireTrajectory: true,
        laneLines: frame.laneLines.map((line) => line.map(([x, y, z]) => [x, y + shift, z])),
      };
    },
  },
  {
    ...base,
    id: 'bsd',
    title: 'BSD 왼쪽 → 오른쪽',
    clip: 'curve',
    start: 18,
    steps: [[0, '왼쪽 · 주의'], [4, '오른쪽 · 위험'], [8, '양쪽']],
    look: '차선에서 빛이 피어오릅니다. 켜질 때 내 차 옆에서 앞으로 번지고, 꺼질 때 천천히 사라집니다',
    change: (frame, seconds, step) => {
      const left = step !== 1;
      const right = step !== 0;
      return {
        ...driving(frame),
        leftBlindspot: left,
        rightBlindspot: right,
        blindspot: { left: { oem: false, vision: left }, right: { oem: right, vision: right } },
        leftBlinker: false,
        rightBlinker: step === 1,
      };
    },
  },
  {
    ...base,
    id: 'tf',
    title: 'TF · 목표 앞차 거리',
    clip: 'multilane',
    start: 16,
    end: 28,
    look: '도로를 가로지르는 선이 앞차와 유지하려는 거리입니다',
    change: (frame, seconds) => ({ ...driving(frame), tFollowM: 24 + 8 * wave(seconds, 12) }),
  },
];
