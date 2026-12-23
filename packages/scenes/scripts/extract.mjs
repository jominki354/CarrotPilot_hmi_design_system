/*
 * 주행 기록 하나를 공개할 수 있는 클립으로 만든다.
 *
 *   node packages/scenes/scripts/extract.mjs <기록 폴더> <클립 이름>
 *
 * 기록 폴더에는 replay.json(carrot.replay.v1)·video.mp4·thumbnail.jpg 가 있어야 한다.
 * 다른 차의 번호판이 읽히는 영상은 먼저 가린 다음에 넣는다. 이 스크립트는 부가 정보만 지운다.
 * 화면에 쓰는 값만 clips/<클립 이름>/ 에 남기고 나머지는 버린다.
 */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { packReplay, unpackReplay } from '../src/replay-format.js';
import { findPhotoMetadata, findVideoMetadata, stripPhoto, stripVideo } from './media.mjs';
import { normalizeReplay } from './normalize.mjs';

const [sourceDir, clipId] = process.argv.slice(2);
if (!sourceDir || !/^[a-z][a-z0-9-]*$/.test(clipId ?? '')) {
  console.error('사용법: node packages/scenes/scripts/extract.mjs <기록 폴더> <클립 이름>');
  process.exit(1);
}

const read = (name) => readFile(path.join(sourceDir, name));
const targetDir = fileURLToPath(new URL(`../clips/${clipId}/`, import.meta.url));

const replay = normalizeReplay(JSON.parse(await read('replay.json')));
const text = JSON.stringify(packReplay(replay));
assert.deepStrictEqual(unpackReplay(JSON.parse(text)), replay, '다시 읽은 값이 원본과 다릅니다');

const video = stripVideo(await read('video.mp4'));
assert.deepEqual(findVideoMetadata(video), [], '영상에 부가 정보가 남아 있습니다');
const poster = stripPhoto(await read('thumbnail.jpg'));
assert.deepEqual(findPhotoMetadata(poster), [], '사진에 부가 정보가 남아 있습니다');

await mkdir(targetDir, { recursive: true });
await writeFile(path.join(targetDir, 'replay.json'), text);
await writeFile(path.join(targetDir, 'video.mp4'), video);
await writeFile(path.join(targetDir, 'poster.jpg'), poster);

const megabytes = (bytes) => `${(bytes / 1e6).toFixed(2)} MB`;
console.log(`${clipId}: 프레임 ${replay.frames.length}개, 기록 ${megabytes(text.length)}, 영상 ${megabytes(video.length)}`);
