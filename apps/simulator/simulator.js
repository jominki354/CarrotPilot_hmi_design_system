import { components, createRenderer, createSteadier, groups } from '@carrot-hmi/hmi';
import { clips, exposeVideo, getScene, sceneExposure, sceneFrame, sceneStep, scenes } from '@carrot-hmi/scenes';
import { button, find, press } from './src/dom.js';
import { createPartList } from './src/parts.js';
import { Player } from './src/player.js';
import { createSourceList } from './src/sources.js';
import { readState, visibleParts, writeState } from './src/state.js';
import { setupTheme } from './src/theme.js';

const SCREENS = ['c3', 'c4'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const state = readState(location.search, {
  isScene: (id) => Boolean(getScene(id)),
  isClip: (id) => clips.some((clip) => clip.id === id),
  isPart: (id) => components.some((part) => part.id === id),
  playing: !calm.matches,
});

const view = {
  message: find('[data-message]'),
  play: find('[data-play]'),
  scrub: find('[data-scrub]'),
  time: find('[data-time]'),
  steps: find('[data-steps]'),
  camera: find('[data-camera]'),
  stage: find('[data-stage]'),
};

// ---------- 화면 ----------
const renderers = new Map();
let epoch = 0;
const steady = createSteadier();

function rendererFor(device) {
  const key = `${device}|${state.lang}`;
  if (!renderers.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    const renderer = createRenderer(canvas, { device, locale: state.lang });
    const entry = { canvas, renderer, ready: false };
    renderer.ready.then(() => {
      entry.ready = true;
      draw();
    }, fail);
    renderers.set(key, entry);
  }
  return renderers.get(key);
}

/** 밖의 밝기를 골랐을 때 영상에 곱하는 값 */
const OUTSIDE = { bright: 2, dark: 0.35 };

const shownDevices = () => (state.device === 'both' ? SCREENS : [state.device]);

/** 지금 고른 것: 장면이면 장면, 아니면 클립 전체 */
function currentSource() {
  if (state.scene) return getScene(state.scene);
  const clip = clips.find(({ id }) => id === state.clip);
  return { title: clip.title, look: clip.summary, clip: clip.id, start: 0, end: clip.duration };
}

function draw() {
  const { clip, source, t } = player;
  if (!clip) return;
  const exposure = OUTSIDE[state.light] ?? sceneExposure(source, t);
  const frame = steady(sceneFrame(source, clip, t, { locale: state.lang, exposure }), epoch);
  const options = {
    time: frame.t,
    video: exposeVideo(clip.video, exposure),
    vehicle: clip.vehicle,
    params: clip.params,
    epoch,
    ...visibleParts(state),
  };
  for (const device of shownDevices()) {
    const { renderer, ready } = rendererFor(device);
    if (ready) renderer.render(frame, options);
  }
  showPosition();
}

function mountScreens() {
  for (const device of SCREENS) {
    const box = find(`[data-screen="${device}"]`);
    box.hidden = !shownDevices().includes(device);
    if (!box.hidden) box.replaceChildren(rendererFor(device).canvas);
  }
  view.stage.dataset.device = state.device;
}

function fail(error) {
  console.error(error);
  view.message.textContent = `화면을 그리지 못했습니다. ${error.message}`;
  view.message.hidden = false;
}

// ---------- 재생 ----------
const player = new Player({
  onFrame: draw,
  onJump: () => { epoch += 1; },
  onPlaying: (playing) => {
    state.playing = playing;
    view.play.textContent = playing ? '멈춤' : '재생';
    view.play.setAttribute('aria-pressed', String(playing));
    saveSoon();
  },
  onError: fail,
});

let stepButtons = [];

function showPosition() {
  const { source, t } = player;
  const seconds = t - source.start;
  const length = source.end - source.start;
  const step = sceneStep(source, t);
  const label = source.steps?.[step]?.[1];
  view.scrub.value = String(seconds);
  view.scrub.setAttribute('aria-valuetext', [`${seconds.toFixed(1)}초`, label].filter(Boolean).join(', '));
  view.time.textContent = `${seconds.toFixed(1)} / ${length.toFixed(1)}초`;
  stepButtons.forEach((element, index) => press(element, index === step));
}

async function openSource({ at = 0 } = {}) {
  const source = currentSource();
  find('[data-title]').textContent = source.title;
  find('[data-look]').textContent = source.look;
  find('[data-source-now]').textContent = source.title;
  sources.select(state);

  stepButtons = (source.steps ?? []).map(([second, label]) => button(label, 'sim-chip', () => jump(second)));
  view.steps.replaceChildren(...stepButtons);
  view.steps.hidden = stepButtons.length === 0;
  view.scrub.max = String(source.end - source.start);
  view.message.textContent = '영상을 불러오는 중입니다.';
  view.message.hidden = false;

  try {
    const opened = await player.open(source, source.start + at, state.playing);
    if (!opened) return;
    view.message.hidden = true;
    for (const element of document.querySelectorAll('.sim-transport :disabled')) element.disabled = false;
  } catch (error) {
    fail(error);
  }
}

function jump(seconds) {
  player.seek(player.source.start + seconds);
  saveSoon();
}

function stepFrame(direction) {
  player.pause();
  player.step(direction);
  saveSoon();
}

// ---------- 주소 ----------
let saving = 0;
/** 이어서 바뀌는 동안에는 주소를 고치지 않는다 */
function saveSoon() {
  clearTimeout(saving);
  saving = setTimeout(() => {
    const seconds = player.clip ? player.t - player.source.start : null;
    history.replaceState(null, '', writeState(state, seconds));
  }, 250);
}

// ---------- 조작 ----------
const sources = createSourceList(find('[data-sources]'), { scenes, clips }, (kind, id) => {
  state.scene = kind === 'scene' ? id : null;
  state.clip = kind === 'clip' ? id : null;
  openSource();
  saveSoon();
});

const parts = createPartList(find('[data-parts]'), { components, groups }, {
  onToggle: (id, visible) => {
    state.solo = null;
    if (visible) state.hidden.delete(id);
    else state.hidden.add(id);
    updateParts();
  },
  onSolo: (id) => {
    state.solo = state.solo === id ? null : id;
    updateParts();
  },
  onReset: () => {
    state.solo = null;
    state.hidden.clear();
    updateParts();
  },
});

function updateParts() {
  parts.update(state);
  press(view.camera, !state.hidden.has('camera'));
  const solo = components.find(({ id }) => id === state.solo);
  const hidden = state.hidden.size;
  find('[data-parts-now]').textContent = solo ? `${solo.name}만` : hidden ? `${hidden}개 숨김` : '모두 보임';
  draw();
  saveSoon();
}

function setupChoice(name, apply) {
  const buttons = [...document.querySelectorAll(`[data-choice="${name}"] button`)];
  const show = () => buttons.forEach((element) => press(element, element.value === String(state[name])));
  for (const element of buttons) {
    element.addEventListener('click', () => {
      state[name] = name === 'speed' ? Number(element.value) : element.value;
      show();
      apply();
      saveSoon();
    });
  }
  show();
}

setupTheme(find('[data-theme-toggle]'));
setupChoice('device', () => { epoch += 1; mountScreens(); draw(); });
setupChoice('lang', () => { epoch += 1; mountScreens(); draw(); });
setupChoice('light', () => {
  if (!state.playing) epoch += 1; // 멈춰 있으면 기다리지 않고 맞춰진 화면을 바로 보여 준다
  draw();
});
setupChoice('speed', () => player.setSpeed(state.speed));
player.setSpeed(state.speed);

view.camera.addEventListener('click', () => {
  if (state.hidden.has('camera')) state.hidden.delete('camera');
  else state.hidden.add('camera');
  updateParts();
});
view.play.addEventListener('click', () => player.toggle());
view.scrub.addEventListener('input', () => jump(Number(view.scrub.value)));
for (const element of document.querySelectorAll('[data-step]')) {
  element.addEventListener('click', () => stepFrame(Number(element.dataset.step)));
}

const fullscreen = find('[data-fullscreen]');
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else find('#viewer').requestFullscreen().catch(fail);
});
document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement ? '전체 화면 닫기' : '전체 화면';
});

document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || !player.clip) return;
  const { target } = event;
  if (target.closest('input, select, textarea')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    stepFrame(event.key === 'ArrowLeft' ? -1 : 1);
  } else if (event.key === ' ' && !target.closest('button, a, summary')) {
    event.preventDefault();
    player.toggle();
  }
});

// 좁은 화면에서는 화면이 먼저 보이도록 목록을 접어 둔다
if (matchMedia('(max-width: 1080px)').matches) {
  for (const element of document.querySelectorAll('[data-fold]')) element.open = false;
}

mountScreens();
updateParts();
openSource({ at: state.t });
