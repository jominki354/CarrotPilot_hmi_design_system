import { trackedCars } from '../tracks.js';
import { TIRES_OK, driving } from './helpers.js';

const base = { group: '밝기' };

/** 0.35(어두움)와 2.45(하얗게 날아감) 사이를 8초마다 오간다 */
function tunnelExposure(seconds) {
  const phase = 0.5 - 0.5 * Math.cos((seconds * Math.PI) / 4);
  return 0.35 + 2.1 * phase * phase * (3 - 2 * phase);
}

export const lightScenes = [
  {
    ...base,
    id: 'white',
    title: '카메라가 하얗게 날아갈 때',
    clip: 'multilane',
    start: 16,
    end: 30,
    look: '하늘과 도로가 하얘도 글자와 선이 읽히는지 봅니다',
    exposure: () => 2.3,
    change: (frame) => ({
      ...driving(frame),
      showRadarInfo: 1,
      radarLeads: trackedCars(frame),
      gpsHasFix: true,
      showTpms: 1,
      tpms: TIRES_OK,
    }),
  },
  {
    ...base,
    id: 'tunnel',
    title: '어두운 곳 → 햇빛 반복',
    clip: 'day',
    start: 14,
    end: 30,
    look: '밝기가 크게 바뀌어도 글자 모양과 읽기 쉬움이 그대로인지 봅니다',
    exposure: tunnelExposure,
    change: driving,
  },
];
