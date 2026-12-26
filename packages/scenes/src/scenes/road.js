import { CRUISE_OFF, driving, slowDown, wave } from './helpers.js';

const base = { group: '길', clip: 'day', start: 14, end: 30 };

/** 휜 정도를 잴 때 앞뒤로 보는 거리(m). 짧으면 길 모양의 잔떨림까지 벽에 나온다 */
const SPAN = 16;

const sideAt = (line, x) => {
  const i = Math.max(1, line.findIndex((point) => point[0] >= x));
  const [a, b] = [line[i - 1], line[i]];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};

/** 길이 굽은 정도와 속도로 어림한 쏠림. 벽이 잘 보이게 조금 키운다 */
function bends({ path, vEgoMps }, travelled) {
  const offset = travelled - Math.floor(travelled);
  const last = path.at(-1)[0] - SPAN;
  const lateral = Array.from({ length: 80 }, (_, cell) => {
    const x = Math.min(Math.max(cell - offset, SPAN), last);
    const curvature = (sideAt(path, x - SPAN) - 2 * sideAt(path, x) + sideAt(path, x + SPAN)) / SPAN ** 2;
    return 1.3 * curvature * vEgoMps ** 2;
  });
  return { travelled, lateral };
}

/** 내 차로 왼쪽과 오른쪽 차선의 종류 번호 */
const LANE_KINDS = [[21, 10], [24, 11], [25, 10], [20, 31], [11, 30], [14, 17]];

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
    id: 'slowdown',
    title: '감속 예고 · 다시 맡기',
    clip: 'multilane',
    start: 16,
    steps: [[0, '평소'], [2, '조금 줄임'], [5, '많이 줄임'], [8, '지나감'], [10, '운전자 개입'], [12, '다시 맡음']],
    look: '곧 속도를 줄이면 길 끝에서부터 붉어지고 많이 줄일수록 내 차 가까이 내려옵니다. 운전자가 개입했다가 놓으면 당근색이 내 차에서 앞으로 차오릅니다. 줄일 속도는 예시 값입니다',
    change: (frame, seconds, step) => ({
      ...driving(frame),
      ...(step === 4 ? { state: 'override', steeringPressed: true } : {}),
      brakeLights: false,
      slowdownKph: [0, 5, 16][step] ?? 0,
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
    id: 'lane-change',
    title: '차선변경과 옆 차',
    clip: 'multilane',
    start: 16,
    steps: [[0, '평소'], [2, '깜빡이 · 옆 차가 있어 기다림'], [6, '옮기는 중'], [11, '다 옮김']],
    look: '방향지시등을 켜면 BSD 빛이 차선 대신 갈 길을 따라 서고, 차선까지 채우던 경로가 내 길 폭으로 좁아집니다. 영상 속 차가 실제로 옮긴 것은 아닙니다',
    change: (frame, seconds, step) => {
      const beside = step === 1 && seconds < 5.5;
      const leaving = step === 1 || step === 2;
      return {
        ...driving(frame),
        activeLaneLine: true,
        tireTrajectory: true,
        leftBlinker: leaving,
        rightBlinker: false,
        laneChanging: step === 2,
        leftBlindspot: beside,
        rightBlindspot: false,
        blindspot: { left: { oem: beside, vision: false }, right: { oem: false, vision: false } },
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
  {
    ...base,
    id: 'curve-wall',
    title: '커브 벽 · 왼쪽 → 오른쪽',
    clip: 'night',
    start: 7.5,
    end: 33,
    steps: [[0, '왼쪽 커브'], [10.5, '곧은 길'], [15.5, '오른쪽 커브']],
    look: '몸이 쏠리는 바깥쪽에 붉은 벽이 서고 벽의 화살이 꺾는 쪽을 가리킵니다. 곧은 길에서는 사라집니다. 쏠리는 세기는 예시 값입니다',
    change: (frame, seconds, step, travelled) => ({ ...driving(frame), curve: bends(frame, travelled) }),
  },
  {
    ...base,
    id: 'cut-in',
    title: '끼어들기 왼쪽 → 오른쪽',
    clip: 'multilane',
    start: 16,
    steps: [[0, '없음'], [2, '왼쪽에서'], [7, '지나감'], [9, '오른쪽에서']],
    look: '들어올 차의 길이 옆 차로에서 자라나 내 길에 합쳐집니다. 들어오는 쪽과 거리는 예시 값입니다',
    change: (frame, seconds, step) => {
      const [side, from] = step === 1 ? [-1, 2] : [1, 9];
      return {
        ...driving(frame),
        cutIn: step % 2 ? { side, distance: 30 - 2.4 * (seconds - from) } : null,
      };
    },
  },
  {
    ...base,
    id: 'lane-kind',
    title: '차선 종류',
    clip: 'multilane',
    start: 8,
    end: 26,
    steps: [
      [0, '노란 실선 · 흰 점선'],
      [3, '노란 겹선 · 흰 실선'],
      [6, '노란 겹선(안쪽 점선) · 흰 점선'],
      [9, '노란 점선 · 파란 실선'],
      [12, '흰 실선 · 파란 점선'],
      [15, '흰 겹선 · 점 표지'],
    ],
    look: '내 차로 양쪽 차선이 종류에 맞는 모양과 색으로 바뀝니다. 종류는 예시 값이라 영상의 차선과 다릅니다',
    change: (frame, seconds, step) => ({
      ...driving(frame),
      leftLaneLine: LANE_KINDS[step][0],
      rightLaneLine: LANE_KINDS[step][1],
      laneLineProbs: frame.laneLineProbs.map((p, i) => (i === 1 || i === 2 ? Math.max(p, 0.9) : p)),
    }),
  },
];
