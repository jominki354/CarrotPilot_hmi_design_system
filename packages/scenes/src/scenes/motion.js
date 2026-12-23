import { CRUISE_OFF, RIGHT_LANE_GUIDE, driving, slowDown } from './helpers.js';

const STEP = {
  cruise: 1,
  steering: 2,
  links: 3,
  setSpeed: 4,
  gap: 5,
  camera: 6,
  lanes: 7,
  blinker: 8,
  blindspot: 9,
  alert: 11,
  laneMode: 13,
  off: 14,
};

export const motionScenes = [
  {
    id: 'motion',
    group: '움직임',
    title: '움직임 모아보기',
    clip: 'day',
    start: 12,
    end: 38,
    steps: [
      [0, '모두 꺼짐'],
      [1.5, '크루즈 켜짐'],
      [3, '조향 켜짐'],
      [4.5, 'NAVI·ROUTE·APN 켜짐'],
      [6, '설정속도 80 → 90'],
      [7.5, '차간 4 → 2'],
      [9, 'cam 60 감속'],
      [10.5, '차로 안내'],
      [12.5, '오른쪽 방향지시등'],
      [15, 'BSD 왼쪽'],
      [17, 'BSD 꺼짐'],
      [18, '경고'],
      [20, '경고 사라짐'],
      [21, 'lanemode'],
      [22.5, '모두 꺼짐'],
    ],
    look: '표시를 하나씩 켜고 끄며 움직임을 봅니다. 모두 한 번 움직이고 멈추며, 반복하는 것은 방향지시등뿐입니다',
    change: (frame, seconds, step) => {
      const linked = step >= STEP.links;
      const cruise = step >= STEP.cruise && step < STEP.off;
      const blindspot = step === STEP.blindspot;
      const changes = {
        ...driving(frame),
        setSpeedKph: step >= STEP.setSpeed ? 90 : 80,
        ...(cruise ? {} : CRUISE_OFF),
        latActive: step >= STEP.steering && step < STEP.off,
        gap: step >= STEP.gap ? 2 : 4,
        alert: null,
        override: null,
        curveSpeedKph: null,
        brakeLights: false,
        gpsHasFix: true,
        navi: linked ? 'NAVI' : '',
        vehicleNaviAvailable: false,
        routeActive: linked,
        activeCarrot: linked ? 2 : 0,
        leftBlinker: false,
        rightBlinker: step === STEP.blinker,
        leftBlindspot: blindspot,
        rightBlindspot: false,
        blindspot: { left: { oem: false, vision: blindspot }, right: { oem: false, vision: false } },
        activeLaneLine: step === STEP.laneMode,
      };
      if (step === STEP.camera || step === STEP.lanes) changes.override = slowDown('cam', 60);
      if (step === STEP.lanes || step === STEP.blinker) changes.laneInfo = RIGHT_LANE_GUIDE;
      if (step === STEP.alert) {
        changes.alert = {
          size: 2,
          status: 1,
          type: '',
          text1: '사각지대에 차량이 감지되었습니다',
          text2: '차선 변경이 일시 보류됩니다',
        };
      }
      return changes;
    },
  },
];
