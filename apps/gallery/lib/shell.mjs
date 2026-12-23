// 모든 문서가 함께 쓰는 틀: 위 줄, 옆 메뉴, 이 페이지에서, 이전·다음, 바닥글
import { escapeHtml as esc, plainText } from './html.mjs';
import { ENTRY } from './packages.mjs';

export const SITE = 'CarrotPilot HMI Design System';
export const REPO = 'https://github.com/jominki354/CarrotPilot_hmi_design_system';

const icon = (size, stroke, body, box = size) => `<svg width="${size}" height="${size}" viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const SEARCH_ICON = icon(16, 1.8, '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/>', 24);
const CLOSE_ICON = icon(16, 1.6, '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/>');
const MENU_ICON = icon(18, 1.6, '<path d="M2.5 5h13M2.5 9h13M2.5 13h13"/>');

export const pagePath = ({ section, slug }) => (section === 'getting-started' ? `${slug}.html` : `${section}/${slug}.html`);

export function prepareToc(html, fail) {
  const items = [];
  let made = 0;
  const body = html.replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/g, (_, attributes = '', inner) => {
    const found = attributes.match(/\sid="([^"]+)"/)?.[1];
    const id = found ?? `sec-${++made}`;
    items.push({ id, label: plainText(inner) });
    return `<h2${found ? attributes : `${attributes} id="${id}"`}>${inner}</h2>`;
  });
  const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) fail(`id 가 겹칩니다: ${id}`);
  return { body, items };
}

export function createShell({ sections, componentGroups, pages }) {
  const inSection = (id) => pages.filter((page) => page.section === id);
  const order = sections.flatMap(({ id }) => inSection(id));

  function navigation(base, active) {
    const current = (href) => (href === active ? ' aria-current="page"' : '');
    const link = (href, label, keywords = '') => `<a href="${base}${href}" data-doc-link="${esc(`${label} ${keywords}`.trim())}"${current(href)}>${esc(label)}</a>`;
    const pageLink = (page) => link(pagePath(page), page.title, `${page.section} ${page.slug} ${page.summary}`);
    const external = (href, label, keywords) => `<a href="${href}" target="_blank" rel="noopener" data-doc-link="${esc(`${label} ${keywords}`)}">${esc(label)}<span class="docs-nav__ext" aria-hidden="true">↗</span><span class="sr-only"> (새 창)</span></a>`;
    const activeSection = sections.find(({ id }) => active.startsWith(`${id}/`))?.id
      ?? (active === 'tokens.html' ? null : 'getting-started');

    const groups = sections.map(({ id, title }) => {
      const list = inSection(id);
      let body;
      if (id === 'components') {
        body = `<div class="docs-nav__links docs-nav__links--overview" data-doc-group>${link('components/index.html', '컴포넌트 개요', 'components 전체 목록')}</div>`
          + componentGroups.map((group) => `<div class="docs-nav__subgroup" data-doc-group><p class="docs-nav__sub">${esc(group.title)}</p><div class="docs-nav__links">${list.filter((page) => page.group === group.id).map(pageLink).join('')}</div></div>`).join('');
      } else {
        const overview = ['foundations', 'guidelines'].includes(id) ? link(`${id}/index.html`, `${title} 개요`, `${id} 전체 목록`) : '';
        body = `<div class="docs-nav__links" data-doc-group>${overview}${list.map(pageLink).join('')}</div>`;
      }
      const open = id === activeSection;
      const count = id === 'getting-started' ? '' : `<span class="docs-nav__count">${list.length}</span>`;
      return `<details class="docs-nav__group" data-nav-group="${id}" data-default-open="${open}"${open ? ' open' : ''}>
          <summary class="docs-nav__summary"><span class="docs-nav__label">${esc(title)}</span><span class="docs-nav__meta">${count}<span class="docs-nav__chev" aria-hidden="true"></span></span></summary>
          <div class="docs-nav__group-body">${body}</div>
        </details>`;
    }).join('\n        ');

    return `<div class="docs-nav__filter"><span class="docs-nav__filter-icon">${SEARCH_ICON}</span><input type="search" data-doc-filter placeholder="찾기 (속도, 색, 경고…)" aria-label="문서 찾기" autocomplete="off" spellcheck="false" /><kbd class="docs-nav__filter-kbd" aria-hidden="true">/</kbd></div>
        <p class="sr-only" data-doc-status aria-live="polite"></p>
        <p class="docs-nav__empty" data-doc-empty hidden>검색 결과가 없습니다.</p>
        ${groups}
        <div class="docs-nav__tools" data-doc-group><p class="docs-nav__tools-title">도구</p><div class="docs-nav__links">${external(`${base}../simulator/`, '시뮬레이터', 'simulator 전체 화면 장면 재생')}${link('tokens.html', '토큰 목록', 'tokens 검색 색 크기 변수')}${external(REPO, 'GitHub', '저장소 소스')}</div></div>`;
  }

  function crumbs(base, page, { overview }) {
    if (page.section === 'getting-started' && page.slug === 'index') return '';
    const section = sections.find(({ id }) => id === page.section);
    const parts = [`<a href="${base}index.html">개요</a>`];
    if (section && !overview && section.id !== 'getting-started') parts.push(`<a href="${base}${section.id}/index.html">${esc(section.title)}</a>`);
    parts.push(`<span aria-current="page">${esc(overview && section ? section.title : page.title)}</span>`);
    return `<nav class="doc-crumbs" aria-label="현재 위치">${parts.join('<span aria-hidden="true">/</span>')}</nav>`;
  }

  function pager(base, page) {
    const at = order.indexOf(page);
    if (at < 0) return '';
    const link = (target, next) => (target
      ? `<a class="doc-pager__link${next ? ' doc-pager__link--next' : ''}" href="${base}${pagePath(target)}"><span class="doc-pager__label">${next ? '다음' : '이전'}</span><span class="doc-pager__title">${esc(target.title)}</span></a>`
      : '');
    return `<nav class="doc-pager" aria-label="이전 및 다음 문서">${link(order[at - 1], false)}${link(order[at + 1], true)}</nav>`;
  }

  /** page = { section, slug, title, summary }, href = 갤러리 폴더 기준 경로 */
  return function render({ page, href, body, toc = [], overview = false, demos = false }) {
    const base = href.includes('/') ? '../' : '';
    const root = `${base}../../`;
    const nav = navigation(base, href);
    const imports = Object.fromEntries(Object.entries(ENTRY).map(([name, file]) => [name, `${root}${file}`]));
    const demoHead = demos ? `
  <link rel="stylesheet" href="${base}assets/demo.css" />
  <script type="importmap">${JSON.stringify({ imports })}</script>
  <script type="module" src="${base}assets/demo.js"></script>` : '';
    const tocHtml = toc.length ? `
        <nav class="doc-toc" aria-label="이 페이지에서">
          <p class="doc-toc__heading">이 페이지에서</p>
          <ul class="doc-toc__list">
            ${toc.map((item) => `<li><a href="#${esc(item.id)}">${esc(item.label)}</a></li>`).join('\n            ')}
          </ul>
        </nav>` : '';
    return `<!doctype html>
<html lang="ko" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="description" content="${esc(page.summary)}" />
  <title>${esc(`${page.title} | ${SITE}`)}</title>
  <link rel="icon" href="${root}packages/brand/assets/carrot.png" type="image/png" />
  <script>
    // 첫 그림부터 고른 밝기로 보이게 한다
    try {
      const theme = localStorage.getItem('carrot-hmi-docs-theme');
      if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
    } catch {}
  </script>
  <link rel="stylesheet" href="${root}packages/brand/fonts.css" />
  <link rel="stylesheet" href="${root}packages/tokens/dist/tokens.css" />
  <link rel="stylesheet" href="${base}assets/site-chrome.css" />
  <link rel="stylesheet" href="${base}assets/docs.css" />${demoHead}
</head>
<body>
  <a class="skip-link" href="#docMain">본문으로 건너뛰기</a>
  <header class="docs-topbar">
    <div class="docs-topbar__left">
      <button class="docs-menu-btn" type="button" data-mobile-nav-open aria-haspopup="dialog" aria-controls="docsNavDialog">${MENU_ICON}<span>메뉴</span></button>
      <a class="docs-brand" href="${base}index.html">
        <img class="docs-brand__mark" src="${root}packages/brand/assets/carrot.png" alt="" width="24" height="24" />
        <span class="docs-brand__name">CarrotPilot HMI</span>
        <span class="docs-brand__sep" aria-hidden="true">/</span>
        <span class="docs-brand__crumb">Design System</span>
      </a>
    </div>
    <div class="docs-topbar__actions">
      <button class="docs-theme-btn" data-theme-toggle type="button">라이트로 보기</button>
    </div>
  </header>
  <div class="docs-layout">
    <aside class="docs-side">
      <nav class="docs-nav" data-docs-nav aria-label="디자인 시스템 문서">
        ${nav}
      </nav>
    </aside>
    <main class="docs-main" id="docMain" tabindex="-1">
      <div class="doc-shell${toc.length ? '' : ' doc-shell--no-toc'}">
        <article class="doc-article">
          ${crumbs(base, page, { overview })}
          ${body}
          ${pager(base, page)}
          <footer class="doc-footer"><span>${SITE}</span><a href="${base}index.html">개요로 돌아가기</a></footer>
        </article>${tocHtml}
      </div>
    </main>
  </div>
  <dialog class="docs-drawer" id="docsNavDialog" aria-labelledby="docsDrawerTitle">
    <div class="docs-drawer__head">
      <span class="docs-drawer__title" id="docsDrawerTitle">문서 메뉴</span>
      <button class="docs-drawer__close" type="button" data-mobile-nav-close aria-label="메뉴 닫기">${CLOSE_ICON}</button>
    </div>
    <div class="docs-drawer__body">
      <nav class="docs-nav" data-docs-nav aria-label="디자인 시스템 문서 (작은 화면)">
        ${nav}
      </nav>
    </div>
  </dialog>
  <script src="${base}assets/docs.js" defer></script>
</body>
</html>
`;
  };
}
