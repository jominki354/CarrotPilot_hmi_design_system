/*
 * 문서 안의 실제 화면 예시.
 *   멈춘 그림  기기마다 하나뿐인 렌더러로 차례대로 그려 옮긴다. 그림이 많아도 큰 캔버스는 늘지 않는다.
 *   재생       자리(Slot)를 가진 예시만 움직인다. 화면 가운데에 가까운 것부터 자리를 받고, 보이지 않으면 내놓는다.
 * 렌더러는 늘 기기 크기 그대로 그리고, 보이는 캔버스에는 필요한 부분만 화면 배율에 맞춰 옮긴다.
 */
const SCREENS = { c3: [2160, 1080], c4: [536, 240] };
const MAX_SLOTS = matchMedia('(pointer: coarse)').matches ? 1 : 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const words = (value) => (value ?? '').split(/\s+/).filter(Boolean);

let api;
const loadApi = () => (api ??= Promise.all([import('@carrot-hmi/hmi'), import('@carrot-hmi/scenes')])
  .then(([hmi, scenes]) => ({ ...hmi, ...scenes })));

let epoch = 0;

// ---------- 그리는 도구 ----------
/** 렌더러와 영상 한 벌. 영상을 자리마다 따로 두어야 서로의 재생 위치를 건드리지 않는다. */
class Rig {
  renderers = new Map();
  clips = new Map();

  async prepare({ device, scene }) {
    this.api = await loadApi();
    if (!this.renderers.has(device)) {
      const canvas = document.createElement('canvas');
      this.renderers.set(device, { canvas, renderer: this.api.createRenderer(canvas, { device, locale: 'ko' }), steady: this.api.createSteadier() });
    }
    if (!this.clips.has(scene.clip)) this.clips.set(scene.clip, this.api.loadClip(scene.clip, { shared: false }));
    const [clip] = await Promise.all([this.clips.get(scene.clip), this.renderers.get(device).renderer.ready]);
    return clip;
  }

  paint(demo, clip) {
    const { canvas, renderer, steady } = this.renderers.get(demo.device);
    const { sceneFrame, sceneExposure, exposeVideo } = this.api;
    const { scene, time } = demo;
    renderer.render({ ...steady(sceneFrame(scene, clip, time), demo.epoch), ...demo.patch }, {
      time,
      video: exposeVideo(clip.video, sceneExposure(scene, time)),
      vehicle: clip.vehicle,
      params: clip.params,
      epoch: demo.epoch,
      ...demo.visibleParts(),
    });
    demo.show(canvas);
  }
}

// ---------- 멈춘 그림 ----------
const stillRig = new Rig();
const waiting = new Set();
let drawing = false;

async function drawStills() {
  if (drawing) return;
  drawing = true;
  while (waiting.size) {
    const list = [...waiting];
    const demo = list.find((item) => item.visible) ?? list[0];
    waiting.delete(demo);
    if (demo.slot) continue;
    try {
      const clip = await stillRig.prepare(demo);
      await clip.seek(demo.time);
      if (demo.slot) continue;
      demo.epoch = ++epoch;
      stillRig.paint(demo, clip);
    } catch (error) {
      demo.fail(error);
    }
  }
  drawing = false;
}

function requestStill(demo) {
  waiting.add(demo);
  drawStills();
}

// ---------- 재생 ----------
class Slot {
  rig = new Rig();
  demo = null;

  async start(demo) {
    this.demo = demo;
    demo.slot = this;
    demo.sync();
    try {
      const clip = await this.rig.prepare(demo);
      if (this.demo !== demo) return;
      this.clip = clip;
      await this.jump();
    } catch (error) {
      if (this.demo === demo) this.stop();
      demo.wants = false;
      demo.fail(error);
    }
  }

  /** 지금 예시의 시각으로 옮긴 뒤 이어서 재생한다 */
  async jump() {
    const { demo, clip } = this;
    const turn = this.turn = {};
    clip.pause();
    await clip.seek(demo.time);
    if (this.turn !== turn || this.demo !== demo) return;
    demo.epoch = ++epoch;
    this.rig.paint(demo, clip);
    await clip.play().catch((error) => {
      if (error.name !== 'AbortError') throw error;
    });
    if (this.turn === turn) this.run(turn);
    else if (this.clip !== clip || !this.turn) clip.pause(); // 기다리는 사이에 자리를 내놓았다
  }

  /** 기록은 20 Hz 라서 시각이 바뀔 때만 다시 그린다 */
  run(turn) {
    const step = () => {
      if (this.turn !== turn) return;
      requestAnimationFrame(step);
      const { demo, clip } = this;
      const { time } = clip;
      if (clip.video.ended || time >= demo.end) {
        demo.time = demo.start;
        this.jump().catch((error) => this.crash(error));
        return;
      }
      if (time === demo.time) return;
      demo.time = time;
      try {
        this.rig.paint(demo, clip);
      } catch (error) {
        this.crash(error);
      }
    };
    requestAnimationFrame(step);
  }

  crash(error) {
    const { demo } = this;
    this.stop();
    demo.wants = false;
    demo.fail(error);
  }

  stop() {
    this.turn = null;
    this.clip?.pause();
    const { demo } = this;
    this.demo = null;
    demo.slot = null;
    demo.sync();
  }
}

const slots = Array.from({ length: MAX_SLOTS }, () => new Slot());
const demos = new Set();

/** 자리를 다시 나눈다. 방금 누른 것이 먼저, 그다음은 화면 가운데에 가까운 순서 */
function arrange() {
  const middle = innerHeight / 2;
  const distance = (demo) => {
    const box = demo.stage.getBoundingClientRect();
    return Math.abs(box.top + box.height / 2 - middle);
  };
  const chosen = document.hidden ? [] : [...demos]
    .filter((demo) => demo.wants && demo.visible && demo.ready)
    .sort((a, b) => (b.pinned - a.pinned) || (distance(a) - distance(b)))
    .slice(0, MAX_SLOTS);
  for (const slot of slots) if (slot.demo && !chosen.includes(slot.demo)) slot.stop();
  for (const demo of chosen) {
    if (!demo.slot) slots.find((slot) => !slot.demo).start(demo);
  }
}
document.addEventListener('visibilitychange', arrange);

// ---------- 예시 하나 ----------
class Demo {
  time = 0;
  epoch = 0;
  full = false;
  wants = false;
  visible = false;
  ready = false;
  pinned = 0;
  slot = null;

  constructor(figure, inherited = {}) {
    this.figure = figure;
    const data = { ...inherited, ...figure.dataset };
    this.device = data.device ?? 'c3';
    this.sceneId = data.scene ?? 'base';
    this.at = Number(data.at ?? 0);
    this.only = words(data.only);
    this.hide = words(data.hide);
    this.bare = 'bare' in data;
    this.moving = 'play' in figure.dataset;
    this.patch = data.patch ? JSON.parse(data.patch) : null;
    this.crop = data.crop ? words(data.crop).map(Number) : [0, 0, ...SCREENS[this.device]];
    this.stage = figure.querySelector('.hmi-demo__stage');
    this.controls = figure.querySelector('.hmi-demo__controls');
    figure.dataset.state = 'loading';
  }

  async mount() {
    try {
      const { getScene } = await loadApi();
      this.scene = getScene(this.sceneId);
      if (!this.scene) throw new Error(`없는 장면입니다: ${this.sceneId}`);
      this.start = this.scene.start;
      this.end = this.scene.end;
      this.time = this.start + this.at;
      this.ready = true;
      this.build();
      requestStill(this);
      arrange();
    } catch (error) {
      this.fail(error);
    }
  }

  build() {
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role', 'img');
    const caption = this.figure.querySelector('figcaption')?.textContent.replace(/\s+/g, ' ').trim();
    this.canvas.setAttribute('aria-label', [`${this.device.toUpperCase()} 화면`, this.scene.title, caption].filter(Boolean).join(', '));
    this.ctx = this.canvas.getContext('2d');

    new ResizeObserver(() => {
      if (this.ready && this.canvas.isConnected && this.size()[0] > this.canvas.width * 1.1 && !this.slot) requestStill(this);
    }).observe(this.stage);

    if (!this.controls) return;
    if (this.moving) {
      this.wants = !calm.matches;
      this.playButton = button('재생', () => {
        this.wants = !this.slot;
        this.pinned = this.wants ? performance.now() : 0;
        arrange();
      });
      this.playButton.classList.add('hmi-demo__play');
      this.controls.append(this.playButton);
      const steps = this.scene.steps ?? [];
      if (steps.length) {
        this.steps = steps.map(([second, label]) => ({
          second,
          element: button(label, () => this.goTo(this.start + second)),
        }));
        this.controls.append(group('장면 단계', this.steps.map(({ element }) => element)));
      }
    }
    if (this.only.length) {
      const part = button('이 부품만', () => this.setFull(false));
      const whole = button('전체 화면', () => this.setFull(true));
      this.viewButtons = [[part, false], [whole, true]];
      const box = group('보이는 범위', [part, whole]);
      box.classList.add('hmi-demo__view');
      this.controls.append(box);
    }
    this.sync();
  }

  goTo(time) {
    this.time = time;
    if (this.slot) this.slot.jump().catch((error) => this.slot?.crash(error));
    else requestStill(this);
    this.sync();
  }

  setFull(full) {
    this.full = full;
    const [, , width, height] = this.area();
    this.stage.style.aspectRatio = `${width}/${height}`;
    if (!this.slot) requestStill(this);
    this.sync();
  }

  area() {
    return this.full ? [0, 0, ...SCREENS[this.device]] : this.crop;
  }

  visibleParts() {
    if (this.full) return {};
    const parts = {};
    const hide = [...this.hide];
    if (this.only.length) parts.only = this.bare ? this.only : [...new Set(['camera', 'scrim', ...this.only])];
    if (this.bare) hide.push('camera', 'scrim');
    if (hide.length) parts.hide = hide;
    return parts;
  }

  /** 보이는 캔버스의 크기. 원본보다 크게 만들지 않는다 */
  size() {
    const [, , width, height] = this.area();
    const scale = Math.min(1, (this.stage.clientWidth * Math.min(devicePixelRatio, 2)) / width);
    return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
  }

  show(source) {
    const [x, y, width, height] = this.area();
    const [w, h] = this.size();
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ctx.imageSmoothingQuality = 'high';
    this.ctx.drawImage(source, x, y, width, height, 0, 0, w, h);
    if (this.figure.dataset.state !== 'ready') {
      this.stage.replaceChildren(this.canvas);
      this.figure.dataset.state = 'ready';
    }
    this.markStep();
  }

  sync() {
    if (this.playButton) this.playButton.textContent = this.slot ? '멈춤' : '재생';
    for (const [element, full] of this.viewButtons ?? []) element.setAttribute('aria-pressed', String(full === this.full));
    this.markStep();
  }

  markStep() {
    if (!this.steps) return;
    const passed = this.steps.filter(({ second }) => second <= this.time - this.start + 0.01);
    const current = passed.at(-1);
    if (current === this.step) return;
    this.step = current;
    for (const step of this.steps) step.element.setAttribute('aria-pressed', String(step === current));
  }

  fail(error) {
    console.error(error);
    this.figure.dataset.state = 'error';
    const text = document.createElement('p');
    text.className = 'hmi-demo__error';
    const reason = document.createElement('small');
    reason.textContent = error.message;
    text.append('화면을 그리지 못했습니다.', reason);
    this.stage.replaceChildren(text);
  }
}

function button(label, onClick) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'hmi-demo__button';
  element.textContent = label;
  element.addEventListener('click', onClick);
  return element;
}

function group(label, children) {
  const element = document.createElement('div');
  element.className = 'hmi-demo__group';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', label);
  element.append(...children);
  return element;
}

// ---------- 화면에 가까워지면 붙인다 ----------
const byStage = new WeakMap();
const near = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    near.unobserve(target);
    byStage.get(target).mount();
  }
}, { rootMargin: '400px 0px' });
const seen = new IntersectionObserver((entries) => {
  for (const { intersectionRatio, target } of entries) byStage.get(target).visible = intersectionRatio >= 0.25;
  arrange();
}, { threshold: [0, 0.25, 0.5, 0.75, 1] });

function register(figure, inherited) {
  const demo = new Demo(figure, inherited);
  demos.add(demo);
  byStage.set(demo.stage, demo);
  near.observe(demo.stage);
  seen.observe(demo.stage);
}

for (const figure of document.querySelectorAll('.hmi-demo')) register(figure);
for (const list of document.querySelectorAll('.hmi-states')) {
  for (const figure of list.querySelectorAll('figure')) register(figure, list.dataset);
}
