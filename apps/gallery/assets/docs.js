(() => {
  const root = document.documentElement;

  // ---------- 밝기 ----------
  const themeKey = 'carrot-hmi-docs-theme';
  const themeButtons = document.querySelectorAll('[data-theme-toggle]');
  const syncTheme = () => {
    const light = root.dataset.theme === 'light';
    for (const button of themeButtons) button.textContent = light ? '다크로 보기' : '라이트로 보기';
  };
  for (const button of themeButtons) {
    button.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem(themeKey, root.dataset.theme);
      } catch {}
      syncTheme();
    });
  }
  syncTheme();

  // ---------- 작은 화면 메뉴 ----------
  const drawer = document.getElementById('docsNavDialog');
  const showCurrent = (container) => {
    const current = container?.querySelector('a[aria-current="page"]');
    if (!current) return;
    const outer = container.getBoundingClientRect();
    const inner = current.getBoundingClientRect();
    if (inner.top < outer.top || inner.bottom > outer.bottom) {
      container.scrollTop += inner.top - outer.top - outer.height / 2 + inner.height / 2;
    }
  };
  document.querySelector('[data-mobile-nav-open]')?.addEventListener('click', () => {
    drawer.showModal();
    requestAnimationFrame(() => showCurrent(drawer.querySelector('.docs-drawer__body')));
  });
  document.querySelector('[data-mobile-nav-close]')?.addEventListener('click', () => drawer.close());
  drawer?.addEventListener('click', (event) => {
    if (event.target === drawer) drawer.close();
  });

  // ---------- 문서 찾기 ----------
  for (const nav of document.querySelectorAll('[data-docs-nav]')) {
    const input = nav.querySelector('[data-doc-filter]');
    const empty = nav.querySelector('[data-doc-empty]');
    const status = nav.querySelector('[data-doc-status]');
    const links = [...nav.querySelectorAll('a[data-doc-link]')];
    const sections = [...nav.querySelectorAll('details.docs-nav__group')];
    const groups = [...nav.querySelectorAll('[data-doc-group]')];
    const anyVisible = (element) => [...element.querySelectorAll('a[data-doc-link]')].some((link) => !link.hidden);
    const apply = () => {
      const query = input.value.trim().toLowerCase();
      for (const link of links) link.hidden = Boolean(query) && !link.dataset.docLink.toLowerCase().includes(query);
      const found = links.filter((link) => !link.hidden).length;
      for (const group of groups) group.hidden = Boolean(query) && !anyVisible(group);
      for (const section of sections) {
        const visible = anyVisible(section);
        section.hidden = Boolean(query) && !visible;
        section.open = query ? visible : section.dataset.defaultOpen === 'true';
      }
      empty.hidden = !query || found > 0;
      status.textContent = query ? (found ? `문서 ${found}개를 찾았습니다.` : '검색 결과가 없습니다.') : '';
    };
    input.addEventListener('input', apply);
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.isComposing || !input.value) return;
      event.preventDefault();
      input.value = '';
      apply();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (document.querySelector('dialog[open]') || document.activeElement?.closest('input, textarea, select')) return;
    const input = document.querySelector('.docs-side [data-doc-filter]');
    if (!input?.offsetParent) return;
    event.preventDefault();
    input.focus();
    input.select();
  });

  // ---------- 토큰 찾기 ----------
  const directory = document.querySelector('[data-token-directory]');
  if (directory) {
    const input = directory.querySelector('input');
    const select = directory.querySelector('select');
    const status = directory.querySelector('[role="status"]');
    const normalize = (text) => text.toLowerCase().replaceAll('.', '-');
    const sections = [...directory.querySelectorAll('section')];
    const groups = [...directory.querySelectorAll('details')].map((element) => ({
      element,
      name: normalize(element.querySelector('.doc-tokens__title').textContent),
      count: element.querySelector('.doc-tokens__meta'),
      rows: [...element.querySelectorAll('dl > div')].map((row) => ({
        row,
        type: row.dataset.type,
        text: normalize(row.textContent),
      })),
      open: element.open,
    }));
    let searching = false;
    const update = () => {
      const query = normalize(input.value.trim());
      const type = select.value;
      let total = 0;
      for (const group of groups) {
        if (!searching) group.open = group.element.open;
        const whole = group.name.includes(query);
        let count = 0;
        for (const item of group.rows) {
          const visible = (!type || item.type === type) && (whole || item.text.includes(query));
          item.row.hidden = !visible;
          if (visible) count += 1;
        }
        group.element.hidden = count === 0;
        group.element.open = query || type ? count > 0 : group.open;
        group.count.textContent = String(count);
        total += count;
      }
      for (const section of sections) section.hidden = !section.querySelector('details:not([hidden])');
      searching = Boolean(query || type);
      if (!total) status.textContent = '일치하는 토큰이 없습니다.';
      else status.textContent = `${searching ? '검색 결과' : '전체'} ${total}개`;
    };
    input.addEventListener('input', update);
    select.addEventListener('change', update);
    if (input.value || select.value) update();
  }

  // ---------- 넓은 표와 코드를 키보드로 넘길 수 있게 ----------
  const wide = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      if (target.scrollWidth > target.clientWidth + 1) target.tabIndex = 0;
      else target.removeAttribute('tabindex');
    }
  });
  for (const element of document.querySelectorAll('.doc-article pre, .table-wrap')) wide.observe(element);

  // ---------- 이 페이지에서 ----------
  const spots = [...document.querySelectorAll('.doc-toc a')]
    .map((link) => ({ link, target: document.getElementById(decodeURIComponent(link.hash.slice(1))) }))
    .filter(({ target }) => target);
  if (spots.length) {
    let waiting = false;
    const update = () => {
      waiting = false;
      const passed = spots.filter(({ target }) => target.getBoundingClientRect().top <= 132);
      const current = passed.at(-1) ?? spots[0];
      for (const { link } of spots) {
        if (link === current.link) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    };
    const request = () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(update);
    };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    update();
  }

  showCurrent(document.querySelector('.docs-side'));
})();
