#!/usr/bin/env node
// 토큰 규칙을 확인한다. 이름을 일부러 없앴다면 --update 로 기준 목록을 다시 만든다.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadTokens, packageRoot } from './tokens-core.mjs';

const MIN_TEXT = { c3: 44, c4: 18 };
// 차마다 붙어 여럿이 함께 뜬다. 읽기보다 도로를 덜 가리는 쪽을 택했다
const SMALL_TEXT = { 'radar-target.c3.size': 30, 'radar-target.c3.distanceSize': 22, 'radar-target.c4.size': 16 };
const MIN_CONTRAST = 4.5;
const MOTION_STEP = 50; // 20 Hz 한 프레임

const tokens = await loadTokens();
const value = Object.fromEntries(tokens.map((t) => [t.path, t.value]));
const problems = [];
const expect = (ok, message) => { if (!ok) problems.push(message); };

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const t of tokens) {
  if (t.type === 'color') expect(/^#[0-9A-F]{6}$/i.test(t.value), `${t.path}: 색은 #RRGGBB 로 적습니다`);
  else if (['number', 'dimension', 'duration', 'fontWeight'].includes(t.type)) expect(Number.isFinite(t.value), `${t.path}: 숫자가 아닙니다`);
  if (t.tier === 'semantic' && t.type === 'color') expect(t.alias, `${t.path}: 의미 색은 원시 색을 가리켜야 합니다`);
  if (t.tier !== 'component') continue;
  const [id, scope] = t.path.split('.');
  expect(t.file === `src/components/${id}.tokens.json`, `${t.path}: 파일 이름과 컴포넌트 이름이 다릅니다`);
  expect(['common', 'c3', 'c4'].includes(scope), `${t.path}: common, c3, c4 가운데 하나여야 합니다`);
  // 레거시를 그대로 옮긴 열만 자기 색을 갖는다
  if (t.type === 'color' && id !== 'side-column') expect(t.alias, `${t.path}: 컴포넌트 색은 의미 토큰을 가리켜야 합니다`);
  if (/(^size|Size)/.test(t.path.split('.').at(-1)) && MIN_TEXT[scope]) expect(t.value >= (SMALL_TEXT[t.path] ?? MIN_TEXT[scope]), `${t.path}: ${t.value}px 는 최소 글자 ${SMALL_TEXT[t.path] ?? MIN_TEXT[scope]}px 보다 작습니다`);
}
for (const t of tokens.filter((x) => x.tier === 'semantic')) {
  if (t.type === 'duration') expect(t.value % MOTION_STEP === 0, `${t.path}: 움직임 시간은 ${MOTION_STEP}ms 배수로 둡니다`);
  const size = /^font\.(c3|c4)\./.exec(t.path);
  if (size) expect(t.value >= MIN_TEXT[size[1]], `${t.path}: 최소 글자보다 작습니다`);
}
const checked = ['color.text.primary', 'color.text.secondary', 'color.status.engaged', 'color.status.caution', 'color.status.danger', 'color.status.go'];
for (const name of checked) {
  const ratio = contrast(value[name], value['color.scrim']);
  expect(ratio >= MIN_CONTRAST, `${name}: 외곽선과의 대비가 ${ratio.toFixed(2)} 입니다`);
}
expect(contrast(value['color.sign.ink'], value['color.sign.face']) >= 7, 'color.sign.ink: 표지판 숫자의 대비가 7 보다 낮습니다');

expect(contrast(value['badge.ink'], value['badge.body']) >= MIN_CONTRAST, 'badge.ink: 빨간 판 위 글자의 대비가 4.5 보다 낮습니다');

const baselineFile = path.join(packageRoot, 'tokens.baseline.json');
const names = tokens.map((t) => t.path).sort();
if (process.argv.includes('--update')) await writeFile(baselineFile, `${JSON.stringify(names, null, 1)}\n`);
const baseline = JSON.parse(await readFile(baselineFile, 'utf8'));
const now = new Set(names);
for (const name of baseline) expect(now.has(name), `${name}: 있던 토큰이 없어졌습니다`);

for (const message of problems) console.error(`오류  ${message}`);
if (problems.length) process.exitCode = 1;
else console.log(`토큰 ${tokens.length}개가 규칙에 맞습니다`);
