#!/usr/bin/env node
// 모든 샘플 장면을 두 기기와 세 언어로 그려 보고, 화면이 지켜야 할 것을 픽셀로 확인한다. site/ 가 있어야 한다.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createSiteServer } from './serve.mjs';

const chrome = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
].find((file) => file && existsSync(file));

/** 브라우저 안에서 돈다 */
async function inspect({ device, minCamera, part, parts }) {
  const { createRenderer, components, locales } = await import('@carrot-hmi/hmi');
  const { baseScene, loadClip, sceneFrame, scenes } = await import('@carrot-hmi/scenes');
  const problems = [];
  const expect = (ok, message) => { if (!ok) problems.push(`${device} ${message}`); };

  // 카메라 대신 고른 회색을 넣으면 화면 요소가 바꾼 곳만 남는다
  const camera = document.createElement('canvas');
  camera.width = 1928;
  camera.height = 1208;
  camera.getContext('2d').fillStyle = '#808080';
  camera.getContext('2d').fillRect(0, 0, 1928, 1208);

  const makeScreen = async (locale = 'ko') => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const hmi = createRenderer(canvas, { device, locale });
    await hmi.ready;
    return { hmi, pixels: () => new Uint32Array(context.getImageData(0, 0, canvas.width, canvas.height).data.buffer) };
  };
  const base = await loadClip(baseScene.clip, { video: false });
  const options = (clip, time, more) => ({ time, vehicle: clip.vehicle, params: clip.params, video: camera, clock: { hm: '14:32', date: '12-23(수)' }, ...more });
  const same = (a, b) => a.every((value, i) => value === b[i]);
  // 반투명을 한 겹 칠할 때마다 1 정도 다르게 반올림될 수 있다. 앞차 박스 둘레는 네 겹까지 겹친다
  const near = (a, b) => {
    const [x, y] = [a, b].map(({ buffer }) => new Uint8Array(buffer));
    return x.every((value, i) => Math.abs(value - y[i]) <= 4);
  };

  const screens = Object.fromEntries(await Promise.all(locales.map(async (locale) => [locale, await makeScreen(locale)])));
  const main = screens.ko;
  const { width, height } = main.hmi;
  main.hmi.render(sceneFrame(baseScene, base, baseScene.start), options(base, 0, { only: ['camera'], epoch: 'camera' }));
  const plain = main.pixels();

  let moments = 0;
  let leastCamera = 1;
  const drawn = new Set();
  for (const scene of [baseScene, ...scenes].filter((_, i) => i % parts === part)) {
    const clip = await loadClip(scene.clip, { video: false });
    for (let t = scene.start + 0.5; t < Math.min(scene.end, scene.start + 12); t += 1.5) {
      moments += 1;
      const at = `${scene.id} ${t}초`;
      try {
        for (const locale of locales) screens[locale].hmi.render(sceneFrame(scene, clip, t, { locale }), options(clip, t, { epoch: scene.id }));
      } catch (error) {
        problems.push(`${device} ${at}: ${error.message}`);
        continue;
      }
      const frame = sceneFrame(scene, clip, t);
      if (frame.alert?.size !== 3) {
        const now = main.pixels();
        let clear = 0;
        for (let i = 0; i < now.length; i += 7) if (Math.abs((now[i] & 255) - (plain[i] & 255)) < 48) clear += 1;
        const share = clear / Math.ceil(now.length / 7);
        leastCamera = Math.min(leastCamera, share);
        expect(share >= minCamera, `${at}: 카메라가 ${Math.round(share * 100)}% 만 보입니다`);
      }
      for (const { id, devices } of components) {
        if (id === 'camera' || drawn.has(id) || !devices.includes(device)) continue;
        main.hmi.render(frame, options(clip, t, { only: ['camera', id], epoch: `${id} ${at}` }));
        if (!same(main.pixels(), plain)) drawn.add(id);
      }
    }
  }

  const result = () => ({ problems, moments, leastCamera, drawn: [...drawn], listed: components.filter((c) => c.id !== 'camera' && c.devices.includes(device)).map((c) => c.id) });
  if (part) return result();

  // 샘플 장면에 없는 상태
  const still = sceneFrame(baseScene, base, baseScene.start + 1);
  const extra = { standby: { ignition: false, started: false }, 'junction-badge': { junctionBadge: '분기' } };
  for (const [id, set] of Object.entries(extra)) {
    if (!components.find((c) => c.id === id).devices.includes(device)) continue;
    main.hmi.render({ ...still, ...set }, options(base, 1, { only: ['camera', id], epoch: id }));
    if (!same(main.pixels(), plain)) drawn.add(id);
  }

  // 같은 기록을 두 번 그리면 같은 그림이다
  const [one, two] = await Promise.all([makeScreen(), makeScreen()]);
  for (let i = 0; i < 30; i += 1) {
    const t = baseScene.start + i / 20;
    for (const { hmi } of [one, two]) hmi.render(sceneFrame(baseScene, base, t), options(base, t));
  }
  expect(near(one.pixels(), two.pixels()), '같은 기록인데 그림이 다릅니다');

  // 제한속도와 신호등은 옆 안내의 길이가 바뀌어도 같은 자리에 있다
  const guide = (mainText, xDistToTurn) => ({ tbt: { xTurnInfo: 2, xDistToTurn, nGoPosDist: 4100, nGoPosTime: 480, atcType: 'prepare', mainText } });
  const lanesAhead = { laneInfo: { count: 6, turnInfo: [2, 8, 8, 8, 8, 32], available: [2, 8, 8, 8, 8, 32], etcInfo: [0, 0, 0, 0, 0, 0] } };
  const contents = [{ tbt: null, laneInfo: null }, guide('삼성역', 277), guide('올림픽대로 잠실종합운동장 방면', 1200), guide('삼성역', 9), { ...guide('삼성역', 90), ...lanesAhead }];
  const signs = contents.map((set, i) => {
    main.hmi.render({ ...still, trafficState: 1, trafficStateCarrot: 1, ...set }, options(base, 1, { only: ['camera', 'speed-limit', 'traffic-light'], epoch: `sign ${i}` }));
    return main.pixels();
  });
  expect(!same(signs[0], plain) && signs.every((sign) => near(sign, signs[0])), '옆 안내에 따라 제한속도나 신호등 자리가 움직입니다');

  // 밖의 밝기: 보통이면 그대로, 눈부시거나 어두우면 달라지되 한 프레임에 튀지 않는다
  const lit = (light, more = {}) => {
    main.hmi.render({ ...still, ...more, light }, options(base, 1, { epoch: `light ${JSON.stringify(light)} ${Object.keys(more)}` }));
    return main.pixels();
  };
  const glare = { exposure: 1, sky: 1 };
  const dark = { exposure: 100, sky: 0 };
  const usual = lit(null);
  expect(near(usual, lit({ exposure: 3, sky: 0.45 })), '보통 밝기인데 화면이 달라집니다');
  expect(!near(usual, lit(glare)) && !near(usual, lit(dark)), '밖의 밝기를 따라가지 않습니다');
  const nextFrame = (light) => {
    lit(glare, { t: still.t });
    main.hmi.render({ ...still, light }, options(base, 1.05, { epoch: `light ${JSON.stringify(glare)} t` }));
    const now = main.pixels();
    main.hmi.reset();
    return new Uint8Array(now.buffer);
  };
  const [x, y] = [nextFrame(glare), nextFrame(dark)];
  // 글자 가장자리 점 몇 개는 외곽선 폭이 조금만 바뀌어도 크게 달라지므로 넓이로 본다
  const changed = (from, to) => from.reduce((count, value, i) => count + (Math.abs(value - to[i]) > 12 ? 1 : 0), 0) / from.length;
  const bytes = (pixels) => new Uint8Array(pixels.buffer);
  const step = changed(x, y);
  const whole = changed(bytes(lit(glare)), bytes(lit(dark)));
  expect(whole > 0.01 && step < whole / 100, `밖의 밝기가 바뀔 때 한 프레임에 화면의 ${(step * 100).toFixed(3)}% 가 튑니다 (끝까지 ${(whole * 100).toFixed(1)}%)`);

  // 가까운 차선은 화면 맨 아래까지 이어진다
  main.hmi.render(still, options(base, 1, { only: ['camera', 'lane-line'], epoch: 'lane' }));
  const lanes = main.pixels();
  const floor = (height - 2) * width;
  let touched = 0;
  for (let i = floor; i < lanes.length; i += 1) if (lanes[i] !== plain[i]) touched += 1;
  if (device === 'c3') expect(touched > 0, '차선이 화면 아래에 닿지 않습니다');

  return result();
}

const server = createSiteServer({ base: '/preview/' });
await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
const url = `http://127.0.0.1:${server.address().port}/preview/apps/simulator/?play=0`;
let browser;
try {
  browser = await chromium.launch(chrome ? { executablePath: chrome } : { channel: 'chrome' });
  // 큰 화면은 오래 걸려서 장면을 나누어 여러 탭에서 함께 본다
  const jobs = [['c3', 0.7, 3], ['c4', 0.5, 1]].flatMap(([device, minCamera, parts]) => Array.from({ length: parts }, (_, part) => ({ device, minCamera, part, parts })));
  const results = await Promise.all(jobs.map(async (job) => {
    const page = await browser.newPage();
    page.setDefaultTimeout(180000);
    await page.goto(url);
    return { device: job.device, ...await page.evaluate(inspect, job) };
  }));
  const problems = results.flatMap((result) => result.problems);
  for (const device of ['c3', 'c4']) {
    const own = results.filter((result) => result.device === device);
    const drawn = new Set(own.flatMap((result) => result.drawn));
    for (const id of own[0].listed) if (!drawn.has(id)) problems.push(`${device} ${id}: 어느 장면에서도 그려지지 않습니다`);
    const moments = own.reduce((sum, result) => sum + result.moments, 0);
    const least = Math.round(Math.min(...own.map((result) => result.leastCamera)) * 100);
    console.log(`${device}: 순간 ${moments}개, 부품 ${drawn.size}개, 카메라가 가장 많이 가려졌을 때 ${least}% 보임`);
  }
  for (const message of problems) console.error(`오류  ${message}`);
  assert.equal(problems.length, 0, `화면 확인: 문제 ${problems.length}개`);
} finally {
  await browser?.close();
  server.close();
}
