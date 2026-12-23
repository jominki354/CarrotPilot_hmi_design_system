#!/usr/bin/env node
// content/ 의 본문 조각을 문서 사이트로 만든다.
//   node apps/gallery/build-docs.mjs           문제가 하나라도 있으면 실패
//   node apps/gallery/build-docs.mjs --draft   아직 없는 문서는 건너뛰고 문제는 알리기만 한다
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { prepareDemos } from './lib/demos.mjs';
import { escapeHtml as esc } from './lib/html.mjs';
import { loadComponents, loadScenes, repoRoot } from './lib/packages.mjs';
import { REPO, SEARCH_ICON, createShell, pagePath, prepareToc } from './lib/shell.mjs';
import { createTokenView } from './lib/tokens-view.mjs';

const draft = process.argv.includes('--draft');
const root = import.meta.dirname;
const contentDir = path.join(root, 'content');
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));

const problems = [];
const report = (where) => (message) => problems.push(`${where}: ${message}`);

const manifest = await readJson(path.join(contentDir, 'docs.manifest.json'));
const tokens = await readJson(path.join(repoRoot, 'packages/tokens/dist/tokens.manifest.json'));
const optional = (name, load) => load().catch((error) => {
  report(name)(error.message);
  return null;
});
const components = await optional('@carrot-hmi/hmi', loadComponents);
const scenes = await optional('@carrot-hmi/scenes', loadScenes);
const componentById = new Map((components ?? []).map((component) => [component.id, component]));
const componentPages = manifest.pages.filter((page) => page.section === 'components');
const titleOf = (id) => componentPages.find((page) => page.slug === id)?.title ?? id;
const groupTitle = (id) => manifest.componentGroups.find((group) => group.id === id)?.title ?? id;
const view = createTokenView(tokens, { componentTitle: titleOf });

// ---------- 목록과 파일, 목록과 코드가 서로 맞는지 ----------
const files = new Set((await readdir(contentDir, { recursive: true }))
  .map((name) => name.replaceAll('\\', '/'))
  .filter((name) => name.endsWith('.html')));
const contentName = ({ section, slug }) => `${section}/${slug}.html`;
const listed = new Set();
for (const page of manifest.pages) {
  const name = contentName(page);
  const fail = report('docs.manifest.json');
  if (listed.has(name)) fail(`같은 문서가 두 번 있습니다: ${name}`);
  listed.add(name);
  if (!files.has(name)) fail(`본문 파일이 없습니다: content/${name}`);
  if (!page.title || !page.summary) fail(`제목이나 설명이 없습니다: ${name}`);
}
for (const name of files) if (!listed.has(name)) report('docs.manifest.json')(`목록에 없는 본문입니다: content/${name}`);

if (!components) report('@carrot-hmi/hmi')('컴포넌트 목록을 읽을 수 없습니다');
else {
  for (const page of componentPages) {
    const meta = componentById.get(page.slug);
    if (!meta) report('@carrot-hmi/hmi')(`문서만 있고 코드에는 없는 컴포넌트: ${page.slug}`);
    else if (meta.group !== page.group) report('@carrot-hmi/hmi')(`${page.slug} 묶음이 다릅니다: 코드 ${meta.group}, 문서 ${page.group}`);
  }
  for (const id of componentById.keys()) {
    if (!componentPages.some((page) => page.slug === id)) report('@carrot-hmi/hmi')(`문서가 없는 컴포넌트: ${id}`);
  }
}
if (!scenes) report('@carrot-hmi/scenes')('장면 목록을 읽을 수 없습니다');

const pages = draft ? manifest.pages.filter((page) => files.has(contentName(page))) : manifest.pages;
const inSection = (id) => pages.filter((page) => page.section === id);
const render = createShell({ ...manifest, pages });

// ---------- 본문 속 자리표 ----------
const COUNTS = {
  components: componentPages.length,
  foundations: manifest.pages.filter((page) => page.section === 'foundations').length,
  guidelines: manifest.pages.filter((page) => page.section === 'guidelines').length,
  templates: manifest.pages.filter((page) => page.section === 'templates').length,
  tokens: tokens.length,
  scenes: scenes?.length ?? 0,
};

function componentTags(meta) {
  const tags = [
    groupTitle(meta.group),
    meta.devices.map((device) => device.toUpperCase()).join(', '),
    meta.status === 'stable' ? '사용 중' : meta.status,
  ].map((text) => `<span class="doc-tag">${esc(text)}</span>`);
  tags.push(`<span class="doc-tag"><a href="${REPO}/blob/main/${esc(meta.source)}">소스</a></span>`);
  return `<div class="doc-tags">${tags.join('')}</div>`;
}

function tokenTables(id, fail) {
  const names = view.groups.has(id) ? [id] : (componentById.get(id)?.tokens ?? []).filter((name) => view.groups.has(name));
  if (!names.length) fail(`토큰이 없는 컴포넌트: ${id}`);
  return `<div class="doc-token-groups">\n  ${names.map(view.componentTable).join('\n  ')}\n</div>`;
}

const table = (section) => `<div class="table-wrap">
  <table class="doc-table hub-resource-table">
    <thead><tr><th>문서</th><th>내용</th></tr></thead>
    <tbody>
      ${inSection(section).map((page) => `<tr><td><a href="${pagePath(page)}">${esc(page.title)}</a></td><td>${esc(page.summary)}</td></tr>`).join('\n      ')}
    </tbody>
  </table>
</div>`;

const componentDirectory = () => `<div class="hub-directory">
  ${manifest.componentGroups.map((group) => {
    const list = inSection('components').filter((page) => page.group === group.id);
    return `<section class="hub-directory__group" aria-labelledby="hub-${group.id}">
    <h3 id="hub-${group.id}">${esc(group.title)}<span class="hub-directory__count">${list.length}</span></h3>
    <ul class="hub-directory__list">${list.map((page) => `<li><a href="${pagePath(page)}">${esc(page.title)}</a></li>`).join('')}</ul>
  </section>`;
  }).join('\n  ')}
</div>`;

const HUB = {
  'foundations-table': () => table('foundations'),
  'guidelines-table': () => table('guidelines'),
  'templates-table': () => table('templates'),
  'components-directory': componentDirectory,
  'foundation-count': () => COUNTS.foundations,
  'guideline-count': () => COUNTS.guidelines,
  'component-count': () => COUNTS.components,
  'template-count': () => COUNTS.templates,
  'token-count': () => COUNTS.tokens,
  'scene-count': () => COUNTS.scenes,
};

function fillPlaceholders(html, fail) {
  const token = (name) => {
    const found = view.byPath.get(name);
    if (!found) fail(`없는 토큰: ${name}`);
    return found;
  };
  const write = {
    // 단위는 붙이지 않는다. 본문이 px 나 ms 를 직접 쓴다
    value: (name) => esc(token(name)?.value ?? name),
    css: (name) => token(name)?.css ?? name,
    swatch: (name) => { const t = token(name); return t ? view.swatch(t) : name; },
    tokens: (id) => tokenTables(id, fail),
    component: (id) => {
      const meta = componentById.get(id);
      if (!meta) fail(`없는 컴포넌트: ${id}`);
      return meta ? componentTags(meta) : '';
    },
    count: (name) => {
      if (!(name in COUNTS)) fail(`없는 개수: ${name}`);
      return String(COUNTS[name] ?? '');
    },
  };
  return html
    .replace(/<!--\s*hub:([\w-]+)\s*-->/g, (match, name) => {
      if (HUB[name]) return String(HUB[name]());
      fail(`모르는 자리표: ${match}`);
      return '';
    })
    .replace(/\{\{([^{}]*)\}\}/g, (match, inner) => {
      const [, kind, name] = inner.trim().match(/^([a-z]+)[.:]([\w.-]+)$/) ?? [];
      if (write[kind]) return write[kind](name);
      fail(`모르는 자리표: ${match}`);
      return match;
    });
}

// ---------- 페이지 쓰기 ----------
const written = new Set();
async function emit(href, html) {
  const file = path.join(root, href);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html, 'utf8');
  written.add(href);
}

let demoCount = 0;
const check = {
  componentIds: components && new Set(componentById.keys()),
  sceneIds: scenes && new Set(scenes.map((scene) => scene.id)),
};
for (const page of pages) {
  const name = contentName(page);
  if (!files.has(name)) continue;
  const fail = report(`content/${name}`);
  let raw = (await readFile(path.join(contentDir, name), 'utf8')).trim();
  // 토큰 표를 따로 놓지 않은 컴포넌트 문서에는 맨 아래에 붙인다
  if (page.section === 'components' && !/\{\{\s*tokens:/.test(raw)
    && componentById.get(page.slug)?.tokens?.some((id) => view.groups.has(id))) {
    raw += `\n<section class="doc-section">\n  <h2>토큰</h2>\n  {{tokens:${page.slug}}}\n</section>`;
  }
  const demos = prepareDemos(fillPlaceholders(raw, fail), { ...check, fail });
  const { body, items } = prepareToc(demos.html, fail);
  demoCount += demos.count;
  await emit(pagePath(page), render({
    page,
    href: pagePath(page),
    body,
    toc: items,
    overview: page.slug === 'index' && page.section !== 'getting-started',
    demos: demos.count > 0,
  }));
}

const card = (page) => `<a class="doc-index__item" href="${page.slug}.html">
      <span class="doc-index__title">${esc(page.title)}</span>
      <span class="doc-index__summary">${esc(page.summary)}</span>
    </a>`;
const cards = (list) => `<div class="doc-index">\n    ${list.map(card).join('\n    ')}\n  </div>`;

const KICKERS = { foundations: 'Foundations', guidelines: 'Guidelines', components: 'Components' };
for (const [id, kicker] of Object.entries(KICKERS)) {
  const { title, summary } = manifest.sections.find((section) => section.id === id);
  const list = inSection(id);
  const sections = id === 'components'
    ? manifest.componentGroups.map((group) => `<section class="doc-section">
  <h2 id="${group.id}">${esc(group.title)}</h2>
  ${cards(list.filter((page) => page.group === group.id))}
</section>`).join('\n')
    : `<section class="doc-section">
  ${cards(list)}
</section>`;
  const { body, items } = prepareToc(`<header class="doc-head">
  <p class="doc-kicker">${kicker}</p>
  <h1>${esc(title)} 개요</h1>
  <p class="doc-lead">${esc(summary)}</p>
  <div class="doc-tags"><span class="doc-tag">문서 ${list.length}개</span></div>
</header>
${sections}`, report(id));
  const href = `${id}/index.html`;
  await emit(href, render({ page: { section: id, slug: 'index', title: `${title} 개요`, summary }, href, body, toc: items, overview: true }));
}

{
  const page = { section: 'tools', slug: 'tokens', title: '토큰 목록', summary: '이름, CSS 변수, 값, 설명으로 찾는 토큰 전체 목록' };
  const tier = (name) => tokens.filter((token) => token.tier === name).length;
  const { body, items } = prepareToc(`<header class="doc-head">
  <p class="doc-kicker">Tools</p>
  <h1>토큰 목록</h1>
  <p class="doc-lead">토큰 원본에서 만든 전체 목록입니다. 이름이나 CSS 변수, 값, 설명으로 찾을 수 있습니다.</p>
  <div class="doc-tags"><span class="doc-tag">의미 ${tier('semantic')}개</span><span class="doc-tag">컴포넌트 ${tier('component')}개</span><span class="doc-tag">원시값 ${tier('primitive')}개</span></div>
</header>
${view.directory(SEARCH_ICON)}`, report('tokens.html'));
  await emit('tokens.html', render({ page, href: 'tokens.html', body, toc: items }));
}

// 이름이 바뀌거나 없어진 문서가 남지 않게 한다
for (const { id } of manifest.sections) {
  for (const name of await readdir(path.join(root, id)).catch(() => [])) {
    if (name.endsWith('.html') && !written.has(`${id}/${name}`)) await rm(path.join(root, id, name));
  }
}

for (const problem of problems) console.error(`${draft ? '알림' : '오류'}  ${problem}`);
console.log(`문서 ${written.size}개, 화면 예시 ${demoCount}개를 만들었습니다${draft ? ' (초안)' : ''}`);
if (problems.length && !draft) {
  console.error(`문제 ${problems.length}개를 고친 뒤 다시 만드세요`);
  process.exitCode = 1;
}
