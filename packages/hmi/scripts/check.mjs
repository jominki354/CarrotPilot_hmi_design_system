#!/usr/bin/env node
// 컴포넌트 목록, 토큰, 코드가 서로 맞는지 확인한다.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { component } from '../../tokens/dist/tokens.js';

const src = path.resolve(import.meta.dirname, '../src');
const problems = [];
const expect = (ok, message) => { if (!ok) problems.push(message); };

const files = new Map();
for (const name of await readdir(src, { recursive: true })) {
  if (name.endsWith('.js')) files.set(name.replaceAll('\\', '/'), await readFile(path.join(src, name), 'utf8'));
}

// 1. 목록: 이름, 묶음, 파일, 화면
const listed = [...files.get('meta.js').matchAll(/^ {2}\[(\w+), '([^']+)'\],$/gm)].map(([, name, file]) => ({ name, file }));
const seen = new Set();
const documented = new Set(['road-layer']);
const screens = ['screens/c3.js', 'screens/c4.js', 'screens/road.js'].map((f) => files.get(f));
for (const { name, file } of listed) {
  const source = files.get(file) || '';
  const at = source.indexOf(`export const ${name} = {`);
  if (at < 0) { problems.push(`${file}: ${name} 이 없습니다`); continue; }
  const meta = new Function(`return ${source.slice(source.indexOf('{', at), source.indexOf('};', at) + 1)}`)();
  expect(!seen.has(meta.id), `${meta.id}: 이름이 겹칩니다`);
  seen.add(meta.id);
  expect(file === `${meta.group}/${meta.id}.js`, `${meta.id}: ${file} 이 묶음과 이름에 맞지 않습니다`);
  expect(meta.name && meta.summary, `${meta.id}: 이름이나 설명이 비었습니다`);
  for (const id of meta.tokens) { expect(component[id], `${meta.id}: 토큰 ${id} 이 없습니다`); documented.add(id); }
  const layer = `layer('${meta.id}'`;
  const onC4 = screens[1].includes(layer) || (screens[2].includes(layer) && meta.devices.includes('c4'));
  const onC3 = screens[0].includes(layer) || screens[2].includes(layer);
  expect(onC3 === meta.devices.includes('c3') && onC4 === meta.devices.includes('c4'), `${meta.id}: devices 가 실제 화면과 다릅니다`);
}
for (const id of Object.keys(component)) expect(documented.has(id), `토큰 ${id}: 쓰는 컴포넌트가 없습니다`);

// 2. 색은 토큰에서만 온다. 마스크를 굽는 layer.js 의 검정만 예외다
for (const [file, source] of files) {
  if (['core/layer.js', 'core/color.js'].includes(file)) continue;
  const found = source.match(/['"`]#[0-9a-f]{3,8}['"`]|rgba?\(\d/i);
  expect(!found, `${file}: 색을 직접 적었습니다 (${found?.[0]})`);
}

// 3. 쓰지 않는 토큰이 없다
const all = [...files.values()].join('\n');
const built = [...all.matchAll(/\bt\[`([^`]+)`\]/g)].map(([, text]) => new RegExp(`^${text.replace(/\$\{[^}]+\}/g, '\\w+')}$`));
for (const [id, scopes] of Object.entries(component)) {
  for (const key of new Set(Object.values(scopes).flatMap(Object.keys))) {
    expect(new RegExp(`\\.${key}\\b|[{,]\\s*${key}\\s*[,}:]`).test(all) || built.some((r) => r.test(key)), `${id}.${key}: 쓰지 않는 토큰입니다`);
  }
}

// 4. 의존은 한 방향이다: core ← layout ← 컴포넌트 ← screens
const LEVEL = { core: 0, layout: 1, road: 2, drive: 2, guide: 2, safety: 2, status: 2, screens: 3 };
for (const [file, source] of files) {
  const from = LEVEL[file.split('/')[0]];
  if (from === undefined) continue;
  for (const [, target] of source.matchAll(/from '(\.[^']+)'/g)) {
    const to = path.posix.join(path.posix.dirname(file), target);
    expect(files.has(to), `${file}: ${target} 파일이 없습니다`);
    expect(LEVEL[to.split('/')[0]] <= from, `${file}: 위 계층 ${to} 를 가져옵니다`);
  }
}

for (const message of problems) console.error(`오류  ${message}`);
if (problems.length) process.exitCode = 1;
else console.log(`컴포넌트 ${seen.size}개와 토큰이 서로 맞습니다`);
