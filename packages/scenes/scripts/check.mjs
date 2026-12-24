/* 공개 저장소에 넣어도 되는 클립인지, 장면이 클립과 맞는지 확인한다. */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { clips } from '../src/clips.js';
import { FRAME_FIELDS, PARAM_FIELDS, SCENE_FIELDS, VEHICLE_FIELDS } from '../src/frame-fields.js';
import { GEOMETRY_KEYS, unpackReplay } from '../src/replay-format.js';
import { baseScene, getScene, sceneExposure, sceneFrame, scenes, sceneStep } from '../src/scenes.js';
import { findPhotoMetadata, findVideoMetadata } from './media.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const LIMITS = { 'replay.json': 3e6, 'video.mp4': 3e6, 'poster.jpg': 1e5 };

const FORBIDDEN = [
  ['IP 주소', /\b\d{1,3}(?:\.\d{1,3}){3}\b/],
  ['주행 기록 이름', /[0-9a-f]{8}--[0-9a-f]{10}/i],
  ['기기 이름', /\b[0-9a-f]{16}\b/i],
  ['git 커밋', /\b[0-9a-f]{40}\b/i],
  ['컴퓨터 경로', /\b[A-Z]:[\\/]|\/(?:home|Users|data\/media)\//],
  ['메일 주소', /[\w.+-]+@[\w-]+\.[a-z]{2,}/i],
  ['위치 값', /"(?:lat|latitude|lon|lng|longitude|altitude|bearing\w*)"/i],
  ['차 이름', /fingerprint|HYUNDAI|KIA_|GENESIS_/],
  ['경로 자리표시', /route=/],
];

const problems = [];
function attempt(label, run) {
  try {
    return run();
  } catch (error) {
    problems.push(`${label}: ${error.message}`);
    return null;
  }
}

function checkText(label, text) {
  for (const [name, pattern] of FORBIDDEN) {
    const found = text.match(pattern);
    if (found) problems.push(`${label}: ${name} 이(가) 있습니다 (${found[0].slice(0, 24)})`);
  }
}

function sameKeys(label, value, allowed) {
  const extra = Object.keys(value).filter((key) => !allowed.includes(key));
  assert.deepEqual(extra, [], `${label} 에 허용하지 않은 값이 있습니다`);
}

function checkReplay(file) {
  sameKeys('기록', file, ['format', 'fps', 'duration', 'vehicle', 'params', 'first', 'changes', 'geometry']);
  sameKeys('vehicle', file.vehicle, VEHICLE_FIELDS);
  sameKeys('params', file.params, PARAM_FIELDS);
  sameKeys('geometry', file.geometry, GEOMETRY_KEYS);
  for (const change of file.changes) sameKeys('changes', change, FRAME_FIELDS);

  const replay = unpackReplay(file);
  const allowed = [...FRAME_FIELDS].sort();
  replay.frames.forEach((frame, index) => {
    assert.deepEqual(Object.keys(frame).sort(), allowed, `${index}번 프레임의 값 목록이 다릅니다`);
    assert.ok(index === 0 || frame.t > replay.frames[index - 1].t, `${index}번 프레임의 시각이 뒤로 갑니다`);
    assert.ok(frame.laneLines.length === 4 && frame.roadEdges.length === 2, `${index}번 프레임의 선 개수가 다릅니다`);
    const points = [frame.path, ...frame.laneLines, ...frame.roadEdges].flat(2);
    assert.ok(points.every(Number.isFinite), `${index}번 프레임의 도로 모양에 숫자가 아닌 값이 있습니다`);
  });
  return replay;
}

/** 이 스크립트에서 쓰는 만큼만 흉내 낸 클립 */
const fakeClip = (replay) => ({
  fps: replay.fps,
  frames: replay.frames,
  frameAt: (t) => replay.frames.findLast((frame) => frame.t <= t + 1e-6) ?? replay.frames[0],
});

function checkScene(scene, replay) {
  assert.ok(replay, `클립 ${scene.clip} 이 없습니다`);
  assert.ok(scene.start >= 0 && scene.start < scene.end && scene.end <= replay.duration, '구간이 클립을 벗어납니다');
  for (const key of ['id', 'group', 'title', 'look']) assert.ok(scene[key], `${key} 가 비어 있습니다`);

  const steps = scene.steps ?? [];
  steps.forEach(([second, label], index) => {
    assert.ok(label, '단계 이름이 비어 있습니다');
    assert.ok(index === 0 ? second === 0 : second > steps[index - 1][0], '단계 시각이 차례대로가 아닙니다');
    assert.ok(second < scene.end - scene.start, `단계 "${label}" 이 장면 밖에 있습니다`);
    assert.equal(sceneStep(scene, scene.start + second), index);
  });

  const clip = fakeClip(replay);
  for (let t = scene.start; t < scene.end; t += 0.5) {
    const source = clip.frameAt(t);
    const before = JSON.stringify(source);
    const frame = sceneFrame(scene, clip, t);
    sameKeys('장면', frame, SCENE_FIELDS);
    assert.equal(JSON.stringify(source), before, '클립의 프레임을 고쳤습니다');
    assert.ok(sceneExposure(scene, t) > 0, '밝기가 0 이하입니다');
  }
}

const folders = (await readdir(path.join(root, 'clips'))).sort();
attempt('clips', () => assert.deepEqual(folders, clips.map(({ id }) => id).sort(), '폴더와 목록이 다릅니다'));

const replays = new Map();
let total = 0;
for (const { id, duration } of clips) {
  const files = await readdir(path.join(root, 'clips', id));
  attempt(id, () => assert.deepEqual(files.sort(), Object.keys(LIMITS).sort(), '있어야 할 파일과 다릅니다'));
  const read = async (name) => {
    const buffer = await readFile(path.join(root, 'clips', id, name));
    total += buffer.length;
    if (buffer.length > LIMITS[name]) problems.push(`${id}/${name}: ${(buffer.length / 1e6).toFixed(2)} MB 로 너무 큽니다`);
    return buffer;
  };

  const text = (await read('replay.json')).toString('utf8');
  checkText(`${id}/replay.json`, text);
  const replay = attempt(`${id}/replay.json`, () => checkReplay(JSON.parse(text)));
  replays.set(id, replay);
  attempt(id, () => assert.equal(replay.duration, duration, '목록의 길이와 다릅니다'));

  const video = await read('video.mp4');
  attempt(`${id}/video.mp4`, () => assert.deepEqual(findVideoMetadata(video), [], '부가 정보가 있습니다'));
  const poster = await read('poster.jpg');
  attempt(`${id}/poster.jpg`, () => assert.deepEqual(findPhotoMetadata(poster), [], '부가 정보가 있습니다'));
}

const all = [baseScene, ...scenes];
attempt('scenes', () => assert.equal(new Set(all.map(({ id }) => id)).size, all.length, 'id 가 겹칩니다'));
for (const scene of all) {
  attempt(`장면 ${scene.id}`, () => {
    assert.equal(getScene(scene.id), scene);
    checkScene(scene, replays.get(scene.clip));
  });
}

for (const folder of ['src', 'src/scenes', 'scripts']) {
  for (const entry of await readdir(path.join(root, folder), { withFileTypes: true })) {
    if (!entry.isFile() || entry.name === 'check.mjs') continue;
    const name = `${folder}/${entry.name}`;
    checkText(name, await readFile(path.join(root, name), 'utf8'));
  }
}

if (problems.length) {
  console.error(problems.map((problem) => `- ${problem}`).join('\n'));
  process.exit(1);
}
console.log(`클립 ${clips.length}개, 장면 ${scenes.length}개 확인 (${(total / 1e6).toFixed(1)} MB)`);
