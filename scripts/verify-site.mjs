#!/usr/bin/env node
// 공개할 site/ 를 하위 경로에서 열어 링크, 오류, 화면 예시, 375px 폭을 확인한다.
//   SITE_URL     이미 떠 있는 사이트를 볼 때
//   CHROME_PATH  Chrome 위치
//   ONLY         이 글자가 들어간 페이지만 볼 때 (예: ONLY=components/speed)
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { createSiteServer } from './serve.mjs';

const site = path.resolve(import.meta.dirname, '../site');
const only = process.env.ONLY ?? '';
const errors = new Set();
const report = (message) => errors.add(message);
const finish = (label) => {
  for (const message of errors) console.error(`오류  ${message}`);
  assert.equal(errors.size, 0, `${label}: 문제 ${errors.size}개`);
};

const files = new Set((await readdir(site, { recursive: true })).map((name) => name.replaceAll('\\', '/')));
const sources = new Map();
for (const name of files) {
  if (/\.(html|css)$/.test(name)) sources.set(name, await readFile(path.join(site, name), 'utf8'));
}

// ---------- 파일만 보고 확인할 수 있는 것: 링크와 id, 저장소에 두면 안 되는 글자 ----------
const origin = 'http://site.test/preview/';
const idsOf = (name) => new Set([...(sources.get(name) ?? '').matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id));
let links = 0;
for (const [name, source] of sources) {
  for (const [, raw] of source.matchAll(/(?:\s(?:src|href)=["']|url\(["']?)([^"'\s)]+)/g)) {
    const url = new URL(raw.replaceAll('&amp;', '&'), new URL(name, origin));
    if (url.origin !== new URL(origin).origin) continue;
    links += 1;
    const target = decodeURIComponent(url.pathname.slice(new URL(origin).pathname.length)) + (url.pathname.endsWith('/') ? 'index.html' : '');
    if (!url.href.startsWith(origin) || !files.has(target)) report(`${name} → ${raw} 파일이 없습니다`);
    else if (url.hash.length > 1 && target.startsWith('apps/gallery/') && !idsOf(target).has(decodeURIComponent(url.hash.slice(1)))) report(`${name} → ${raw} 위치가 없습니다`);
  }
  if (/\{\{|&lt;!-- hub:|<!--\s*hub:/.test(source)) report(`${name} 채우지 않은 자리표가 있습니다`);
}
finish('링크');
console.log(`링크 ${links}개를 확인했습니다`);

// ---------- Chrome 으로 열어 보기 ----------
const chrome = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
].find((file) => file && existsSync(file));

let server = null;
let base = process.env.SITE_URL;
if (!base) {
  server = createSiteServer({ base: '/preview/' });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}/preview/`;
}

/** 캔버스가 한 가지 색으로만 차 있지 않은지 */
const hasPicture = (canvas) => {
  const small = document.createElement('canvas');
  small.width = 160;
  small.height = 80;
  const context = small.getContext('2d', { willReadFrequently: true });
  context.drawImage(canvas, 0, 0, small.width, small.height);
  const { data } = context.getImageData(0, 0, small.width, small.height);
  let low = 765;
  let high = 0;
  for (let i = 0; i < data.length; i += 4) {
    const sum = (data[i] + data[i + 1] + data[i + 2]) * (data[i + 3] / 255);
    low = Math.min(low, sum);
    high = Math.max(high, sum);
  }
  return high - low > 24;
};

async function checkDemos(page, name) {
  const figures = page.locator('.hmi-demo, .hmi-states > figure');
  const count = await figures.count();
  for (let i = 0; i < count; i += 1) {
    const figure = figures.nth(i);
    const label = `${name} 화면 예시 ${i + 1}`;
    await figure.locator('.hmi-demo__stage').scrollIntoViewIfNeeded();
    const state = await figure.evaluate((element) => new Promise((resolve) => {
      const check = () => {
        if (element.dataset.state && element.dataset.state !== 'loading') resolve(element.dataset.state);
      };
      new MutationObserver(check).observe(element, { attributes: true });
      setTimeout(() => resolve('시간 초과'), 20000);
      check();
    }));
    if (state !== 'ready') report(`${label}: ${state} ${await figure.locator('.hmi-demo__stage').innerText()}`);
    else if (!await figure.locator('canvas').evaluate(hasPicture)) report(`${label}: 빈 화면입니다`);
  }
  return count;
}

let browser;
try {
  browser = await chromium.launch(chrome ? { executablePath: chrome } : { channel: 'chrome' });
  const open = async (options) => {
    const page = await browser.newPage(options);
    page.setDefaultTimeout(30000);
    page.on('pageerror', (error) => report(`${page.url()} ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') report(`${page.url()} ${message.text()} ${message.location().url}`);
    });
    page.on('response', (response) => {
      if (response.status() >= 400) report(`${response.status()} ${response.url()}`);
    });
    page.on('request', (request) => {
      if (/^https?:/.test(request.url()) && !request.url().startsWith(base)) report(`${page.url()} 밖으로 나가는 요청 ${request.url()}`);
    });
    return page;
  };

  const page = await open({ viewport: { width: 1280, height: 840 }, reducedMotion: 'reduce' });
  if (!only) {
    await page.goto(base);
    await page.locator('#docMain').waitFor();
    assert.equal(page.url(), new URL('apps/gallery/', base).href);
  }

  const names = [...sources.keys()].filter((name) => name.startsWith('apps/') && name.endsWith('.html') && name.includes(only)).sort();
  let demos = 0;
  let playing = null;
  for (const name of names) {
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.goto(new URL(name, base).href);
    if (name.startsWith('apps/gallery/')) {
      await page.locator('#docMain h1').waitFor();
      demos += await checkDemos(page, name);
      if (!playing && await page.locator('.hmi-demo[data-play]').count()) playing = name;
    } else {
      const canvas = page.locator('canvas').first();
      await canvas.waitFor();
      await page.waitForFunction(hasPicture, await canvas.elementHandle()).catch(() => report(`${name} 빈 화면입니다`));
    }
    await page.setViewportSize({ width: 375, height: 812 });
    const overflow = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth <= width) return null;
      const wide = [...document.body.querySelectorAll('*')]
        .find((element) => element.getBoundingClientRect().right > width + 1 && !element.closest('.table-wrap, pre, dialog'));
      return `${document.documentElement.scrollWidth}px ${wide?.tagName ?? ''} ${wide?.className ?? ''}`;
    });
    if (overflow) report(`${name} 375px 에서 옆으로 넘칩니다: ${overflow}`);
  }
  await page.close();
  console.log(`페이지 ${names.length}개, 화면 예시 ${demos}개를 열었습니다`);

  if (playing) {
    const moving = await open({ viewport: { width: 1280, height: 840 } });
    await moving.goto(new URL(playing, base).href);
    const figure = moving.locator('.hmi-demo[data-play]').first();
    await figure.scrollIntoViewIfNeeded();
    const button = figure.locator('.hmi-demo__play');
    await button.filter({ hasText: '멈춤' }).waitFor();
    const picture = () => figure.locator('canvas').evaluate((canvas) => canvas.toDataURL('image/jpeg', 0.5));
    const before = await picture();
    await moving.waitForTimeout(1000);
    if (await picture() === before) report(`${playing} 재생이 멈춰 있습니다`);
    await button.click();
    await button.filter({ hasText: '재생' }).waitFor();
    await moving.close();
  }

  finish('사이트');
  console.log(`모두 통과했습니다 (${base})`);
} finally {
  await browser?.close();
  server?.close();
}
