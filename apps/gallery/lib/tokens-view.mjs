// 토큰 manifest 하나로 본문 속 값, 색 칩, 컴포넌트 표, 전체 목록을 만든다.
import { escapeHtml as esc } from './html.mjs';

const LEVELS = [['common', '공통'], ['c3', 'C3'], ['c4', 'C4']];
const TYPES = [
  ['color', '색'],
  ['dimension', '크기'],
  ['number', '숫자'],
  ['duration', '시간'],
  ['fontFamily', '글꼴'],
  ['fontWeight', '굵기'],
  ['string', '문자'],
];

function formatValue({ type, value }) {
  if (type === 'dimension') return `${value}px`;
  if (type === 'duration') return `${value}ms`;
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

const chip = (token) => (token.type === 'color'
  ? `<span class="doc-chip" style="--chip:${esc(token.value)}" aria-hidden="true"></span>`
  : '');

export function createTokenView(tokens, { componentTitle }) {
  const byPath = new Map(tokens.map((token) => [token.path, token]));
  const groups = new Map();
  for (const token of tokens) {
    if (token.tier !== 'component') continue;
    const id = token.path.split('.')[0];
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(token);
  }

  function swatch(token) {
    return `<span class="doc-swatch-inline">${chip(token)}<code>${esc(token.path)}</code> <span>${esc(formatValue(token))}</span></span>`;
  }

  function valueCell(token) {
    if (!token) return '<td><span class="doc-token-none">없음</span></td>';
    const alias = token.alias ? `<span class="doc-token-value">${esc(token.alias)}</span>` : '';
    return `<td><span class="doc-token-cell">${chip(token)}<code>${esc(formatValue(token))}</code></span>${alias}</td>`;
  }

  /** 한 컴포넌트의 토큰을 이름 한 줄에 공통, C3, C4 로 나란히 놓는다 */
  function componentTable(id) {
    const list = groups.get(id);
    const rows = new Map();
    for (const token of list) {
      const [, level, ...rest] = token.path.split('.');
      const known = LEVELS.some(([key]) => key === level);
      const name = known ? rest.join('.') : token.path.split('.').slice(1).join('.');
      if (!rows.has(name)) rows.set(name, {});
      rows.get(name)[known ? level : 'common'] = token;
    }
    const used = LEVELS.filter(([key]) => [...rows.values()].some((row) => row[key]));
    const body = [...rows].map(([name, row]) => {
      const description = LEVELS.map(([key]) => row[key]?.description).find(Boolean) ?? '';
      return `<tr><td><code>${esc(name)}</code></td>${used.map(([key]) => valueCell(row[key])).join('')}<td>${esc(description)}</td></tr>`;
    }).join('\n            ');
    return `<details class="doc-tokens">
    <summary class="doc-tokens__summary">
      <span class="doc-tokens__title">${esc(componentTitle(id))} 토큰</span>
      <span class="doc-tokens__meta">${list.length}개</span>
      <span class="doc-tokens__chev" aria-hidden="true"></span>
    </summary>
    <div class="doc-tokens__body">
      <p class="doc-tokens__desc"><code>packages/tokens/src/components/${esc(id)}.tokens.json</code>에서 만든 표입니다. 이름 앞에는 <code>${esc(id)}.common</code>, <code>${esc(id)}.c3</code>, <code>${esc(id)}.c4</code>가 붙습니다.</p>
      <div class="table-wrap">
        <table class="doc-table doc-table--tokens">
          <thead><tr><th>이름</th>${used.map(([, label]) => `<th>${label}</th>`).join('')}<th>설명</th></tr></thead>
          <tbody>
            ${body}
          </tbody>
        </table>
      </div>
    </div>
  </details>`;
  }

  function directory(searchIcon) {
    const rows = (list) => list.map((token) => {
      const alias = token.alias ? ` <span class="doc-token-value">${esc(token.alias)}</span>` : '';
      return `<div data-type="${esc(token.type)}">
            <dt><code>${esc(token.path)}</code><span class="doc-token-css">${esc(token.css)}</span></dt>
            <dd class="token-directory__value">${chip(token)}<span>${esc(formatValue(token))}</span>${alias}</dd>
            <dd class="token-directory__note">${esc(token.description)}</dd>
          </div>`;
    }).join('\n          ');
    const group = (title, list, open = false) => `<details class="doc-tokens"${open ? ' open' : ''}>
        <summary class="doc-tokens__summary"><span class="doc-tokens__title">${esc(title)}</span>
          <span class="doc-tokens__meta">${list.length}</span><span class="doc-tokens__chev" aria-hidden="true"></span></summary>
        <div class="doc-tokens__body"><dl>
          ${rows(list)}
        </dl></div>
      </details>`;
    const tier = (name) => tokens.filter((token) => token.tier === name);
    const types = TYPES.filter(([type]) => tokens.some((token) => token.type === type));
    return `<div class="token-directory" data-token-directory>
    <div class="token-directory__tools">
      <div class="docs-nav__filter"><span class="docs-nav__filter-icon">${searchIcon}</span>
        <input type="search" aria-label="토큰 검색" placeholder="예: status.engaged, speed.c3, 232" autocomplete="off" spellcheck="false" />
      </div>
      <select aria-label="토큰 종류">
        <option value="">모든 종류</option>
        ${types.map(([type, label]) => `<option value="${type}">${label}</option>`).join('')}
      </select>
    </div>
    <p role="status" class="doc-tokens__desc">전체 ${tokens.length}개</p>
    <section class="doc-section">
      <h2 id="semantic">의미</h2>
      <div class="doc-token-groups">
      ${group('의미 토큰', tier('semantic'), true)}
      </div>
    </section>
    <section class="doc-section">
      <h2 id="component">컴포넌트</h2>
      <div class="doc-token-groups">
      ${[...groups].map(([id, list]) => group(componentTitle(id) === id ? id : `${componentTitle(id)} ${id}`, list)).join('\n      ')}
      </div>
    </section>
    <section class="doc-section">
      <h2 id="primitive">원시값</h2>
      <p>토큰 원본 안에서만 씁니다. 화면 코드는 의미와 컴포넌트 토큰을 읽습니다.</p>
      <div class="doc-token-groups">
      ${group('원시값', tier('primitive'))}
      </div>
    </section>
  </div>`;
  }

  return { byPath, groups, swatch, componentTable, directory };
}
