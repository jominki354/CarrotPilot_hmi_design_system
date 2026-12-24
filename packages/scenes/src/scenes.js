/*
 * 샘플 장면. 주행 기록에 나오지 않는 표시를 실제 카메라 영상 위에서 움직이는 상태로 본다.
 * 장면이 넣는 값은 모두 만든 것이며 실제 주행에서 나온 값이 아니다.
 */
import { deviceScenes } from './scenes/device.js';
import { guideScenes } from './scenes/guide.js';
import { lightScenes } from './scenes/light.js';
import { monitorScenes } from './scenes/monitor.js';
import { motionScenes } from './scenes/motion.js';
import { radarScenes } from './scenes/radar.js';
import { roadScenes } from './scenes/road.js';
import { translateFrame } from './translate.js';

export const scenes = [
  ...motionScenes,
  ...radarScenes,
  ...lightScenes,
  ...roadScenes,
  ...monitorScenes,
  ...deviceScenes,
  ...guideScenes,
];

/** 아무 값도 바꾸지 않은 기본 화면. 목록(scenes)에는 넣지 않는다. */
export const baseScene = {
  id: 'base',
  group: '기본',
  title: '기록 그대로',
  clip: 'day',
  start: 14,
  end: 30,
  look: '값을 바꾸지 않은 주행 화면입니다',
};

export const getScene = (id) => (id === baseScene.id ? baseScene : scenes.find((scene) => scene.id === id));

const secondsIn = (scene, t) => Math.min(scene.end - scene.start, Math.max(0, t - scene.start));

/** 클립 시각 t 에 해당하는 단계 번호. 단계가 없는 장면은 0 이다. */
export function sceneStep(scene, t) {
  const seconds = secondsIn(scene, t);
  const next = (scene.steps ?? []).findIndex(([from]) => from > seconds + 1e-6);
  return Math.max(0, (next < 0 ? scene.steps?.length ?? 0 : next) - 1);
}

/** 클립 시각 t 의 카메라 밝기. 1 이 원래 밝기다. */
export const sceneExposure = (scene, t) => scene?.exposure?.(secondsIn(scene, t)) ?? 1;

/** 장면이 영상을 밝히거나 어둡게 하면 밖의 밝기 값도 같이 바꾼다. 어두운 쪽 노출값은 밤 기록에 맞춘 것이다 */
function exposedLight(light, exposure) {
  if (!light || exposure === 1) return light;
  return { sky: Math.min(1, light.sky * exposure), exposure: Math.max(light.exposure, 100 * (1 - exposure)) };
}

const distances = new WeakMap();

/** 클립 처음부터 그 프레임까지 달린 거리(m). 클립마다 한 번만 더한다 */
function travelledTo(clip, frame) {
  if (!distances.has(clip)) {
    let sum = 0;
    distances.set(clip, new Map(clip.frames.map((each) => [each, sum += (each.vEgoMps || 0) / clip.fps])));
  }
  return distances.get(clip).get(frame) ?? 0;
}

/** 장면의 값을 넣은 프레임. locale 은 장면이 만든 문장의 언어, exposure 는 장면 대신 쓸 카메라 밝기다. */
export function sceneFrame(scene, clip, t, { locale = 'ko', exposure } = {}) {
  const frame = clip.frameAt(t);
  const changes = scene?.change?.(frame, secondsIn(scene, frame.t), sceneStep(scene, frame.t), travelledTo(clip, frame));
  const light = exposedLight(frame.light, exposure ?? sceneExposure(scene, frame.t));
  return translateFrame({ ...frame, light, ...changes }, locale);
}
