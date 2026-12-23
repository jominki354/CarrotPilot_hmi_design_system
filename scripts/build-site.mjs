// 공개할 파일만 site/ 로 모은다. 폴더 구조를 그대로 두어 상대 경로가 저장소에서와 똑같이 이어진다.
import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'site');
const files = [
  'index.html',
  'apps/gallery/index.html',
  'apps/gallery/resources.html',
  'apps/gallery/tokens.html',
  'apps/gallery/foundations',
  'apps/gallery/guidelines',
  'apps/gallery/components',
  'apps/gallery/templates',
  'apps/gallery/assets',
  'apps/simulator',
  'packages/tokens/dist/tokens.js',
  'packages/tokens/dist/tokens.css',
  'packages/brand/index.js',
  'packages/brand/fonts.css',
  'packages/brand/fonts',
  'packages/brand/assets',
  'packages/hmi/src',
  'packages/scenes/src',
  'packages/scenes/clips',
];
const skip = new Set(['node_modules', 'package.json', 'scripts']);

await rm(output, { recursive: true, force: true });
await mkdir(output);
for (const file of files) {
  await cp(path.join(root, file), path.join(output, file), {
    recursive: true,
    filter: (source) => !skip.has(path.basename(source)),
  });
}
console.log('site/ 를 만들었습니다');
