import { roadsideObjects, trackedCars } from '../tracks.js';
import { driving } from './helpers.js';

const base = { group: '레이더', clip: 'multilane', start: 16, end: 30 };

/** 'multilane' 구간의 평균 속도(m/s) */
const CAR_SPEED = 18.6;

export const radarScenes = [
  {
    ...base,
    id: 'radar1',
    title: '레이더 1 · 속도',
    look: '차 지붕 위 숫자가 그 차의 속도(km/h)입니다. 내 차보다 느리면 노란색입니다',
    change: (frame) => ({ ...driving(frame), showRadarInfo: 1, radarLeads: trackedCars(frame) }),
  },
  {
    ...base,
    id: 'radar2',
    title: '레이더 2 · 속도와 거리',
    look: '속도 바로 아래 작은 회색 글자가 그 차까지의 거리(m)입니다',
    change: (frame) => ({ ...driving(frame), showRadarInfo: 2, radarLeads: trackedCars(frame) }),
  },
  {
    ...base,
    id: 'radar3',
    title: '레이더 3 · 정지 물체까지',
    look: '길가의 * 는 멈춰 있는 물체입니다. 가까워지며 지나갑니다',
    change: (frame, seconds) => ({
      ...driving(frame),
      showRadarInfo: 3,
      radarLeads: [...trackedCars(frame), ...roadsideObjects(seconds, CAR_SPEED)],
    }),
  },
  {
    ...base,
    id: 'lead2',
    title: '앞차와 앞앞차',
    clip: 'city',
    start: 2,
    end: 12,
    look: '앞차 박스 뒤의 작은 박스가 두 번째 차와 그 거리입니다',
    change: (frame) => {
      const lead = frame.leadOne;
      if (!lead) return driving(frame);
      return {
        ...driving(frame),
        leadTwo: {
          dRel: lead.dRel + 15,
          yRel: 0.1,
          vRel: 0,
          vLead: lead.vLead,
          vLat: 0,
          radar: true,
          radarTrackId: 9,
          modelProb: 0.8,
          status: true,
        },
      };
    },
  },
  {
    ...base,
    id: 'stopobj',
    title: '정지 물체 콘',
    clip: 'day',
    start: 18,
    end: 26,
    look: '앞차 없이 멈춘 물체를 잡았을 때 길 위에 콘이 섭니다',
    change: (frame, seconds) => ({
      ...driving(frame),
      leadOne: null,
      brakeLights: true,
      stopObject: { visible: true, dRel: Math.max(5, 24 - seconds * 2.6) },
    }),
  },
];
