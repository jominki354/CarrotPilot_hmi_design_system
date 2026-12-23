/*
 * 주행 기록과 카메라 영상을 같은 시각으로 묶는다.
 *
 * 기록의 i번째 프레임은 (i/fps, (i+1)/fps] 구간의 값이고 t 는 그 끝이다. 같은 구간의 영상 장면은
 * 구간 가운데에 있으므로, 영상은 언제나 t 보다 반 프레임 앞을 가리킨다.
 */
import { clipInfo } from './clips.js';
import { unpackReplay } from './replay-format.js';

const EPSILON = 1e-6;
/** 영상 맨 끝을 가리키면 장면이 나오지 않는 브라우저가 있어 조금 앞에서 멈춘다. */
const VIDEO_TAIL = 0.02;
/** 새 장면이 화면에 올라왔다는 신호를 기다리는 시간. 같은 장면이면 신호가 오지 않는다. */
const PRESENT_WAIT_MS = 60;

const once = (target, type) => new Promise((resolve, reject) => {
  target.addEventListener(type, resolve, { once: true });
  target.addEventListener('error', () => reject(new Error('영상을 읽을 수 없습니다')), { once: true });
});

function createVideo(src) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'none'; // 처음 쓸 때 읽는다. 기록만 쓰는 곳에서 영상까지 받지 않게 한다.
  video.src = src;
  return video;
}

function openVideo(video) {
  if (video.error) return Promise.reject(new Error('영상을 읽을 수 없습니다'));
  if (video.readyState >= 2) return Promise.resolve();
  const loaded = once(video, 'loadeddata');
  if (video.preload !== 'auto') {
    video.preload = 'auto';
    video.load();
  }
  return loaded;
}

class Clip {
  #seeking = Promise.resolve();
  #time;
  #startedAt = null;
  #rate = 1;

  constructor(info, replay, video) {
    this.id = info.id;
    this.title = info.title;
    this.fps = replay.fps;
    this.duration = replay.duration;
    this.vehicle = replay.vehicle;
    this.params = replay.params;
    this.frames = replay.frames;
    this.video = video;
    this.#time = this.frames[0].t;
  }

  /** t 까지 도착한 마지막 프레임 */
  frameAt(t) {
    const { frames, fps } = this;
    let index = Math.floor((t - frames[0].t) * fps + EPSILON);
    index = Math.min(frames.length - 1, Math.max(0, index));
    while (index > 0 && frames[index].t > t + EPSILON) index--;
    while (index < frames.length - 1 && frames[index + 1].t <= t + EPSILON) index++;
    return frames[index];
  }

  /** 기록 시각 t 와 같은 장면이 있는 영상 위치(초) */
  videoTime(t) {
    const end = Number.isFinite(this.video?.duration) ? this.video.duration - VIDEO_TAIL : Infinity;
    return Math.min(Math.max(0, this.frameAt(t).t - 0.5 / this.fps), end);
  }

  /** 지금 보이는 장면의 기록 시각(초). 재생 중에는 영상이 시계이고, 영상이 없으면 실제 시간이 흐른다. */
  get time() {
    if (this.video) {
      if (this.video.paused) return this.#time;
      const index = Math.floor(this.video.currentTime * this.fps + EPSILON);
      return this.frames[Math.min(index, this.frames.length - 1)].t;
    }
    if (this.#startedAt === null) return this.#time;
    const elapsed = ((performance.now() - this.#startedAt) / 1000) * this.#rate;
    return this.frameAt(this.#time + elapsed).t;
  }

  get playing() {
    return this.video ? !this.video.paused : this.#startedAt !== null;
  }

  /**
   * 기록 시각 t 로 옮긴다. 영상이 그 장면을 보일 준비가 되면 끝난다.
   * 여러 곳에서 한꺼번에 불러도 차례대로 처리하며, 다음 차례는 기다리던 쪽이 그림을 그린 뒤에 시작한다.
   */
  seek(t) {
    const run = this.#seeking.then(() => this.#seekNow(t));
    this.#seeking = run.catch(() => {}).then(() => new Promise((resolve) => { setTimeout(resolve); }));
    return run;
  }

  async #seekNow(t) {
    const wasPlaying = this.playing;
    this.#time = this.frameAt(t).t;
    if (!this.video) {
      if (wasPlaying) this.#startedAt = performance.now();
      return;
    }
    const { video } = this;
    await openVideo(video);
    const target = this.videoTime(t);
    if (!video.seeking && Math.abs(video.currentTime - target) < 0.001) return;

    let present;
    const presented = new Promise((resolve) => { present = resolve; });
    const callback = video.requestVideoFrameCallback?.(present);
    const seeked = once(video, 'seeked');
    video.currentTime = target;
    await seeked;
    if (callback === undefined) return;
    await Promise.race([presented, new Promise((resolve) => { setTimeout(resolve, PRESENT_WAIT_MS); })]);
    video.cancelVideoFrameCallback(callback);
  }

  /** 지금 위치부터 재생한다. */
  async play(rate = 1) {
    this.#time = this.time;
    this.#rate = rate;
    if (!this.video) {
      this.#startedAt = performance.now();
      return;
    }
    await this.#seeking;
    await openVideo(this.video);
    this.video.playbackRate = rate;
    await this.video.play();
  }

  pause() {
    this.#time = this.time;
    this.#startedAt = null;
    this.video?.pause();
  }
}

const replays = new Map();
const shared = new Map();

/** 실패한 결과는 남기지 않아 다시 시도할 수 있다. */
function remember(store, key, load) {
  if (!store.has(key)) {
    const pending = load();
    store.set(key, pending);
    pending.catch(() => store.delete(key));
  }
  return store.get(key);
}

const loadReplay = (info) => remember(replays, info.id, async () => {
  const response = await fetch(info.replay);
  if (!response.ok) throw new Error(`주행 기록을 읽을 수 없습니다: ${info.id} (${response.status})`);
  return unpackReplay(await response.json());
});

/**
 * 클립을 읽는다. 같은 조건으로 다시 부르면 같은 객체가 나온다.
 *  video   false 면 영상 없이 기록만 쓴다.
 *  shared  false 면 영상을 따로 가진 새 객체를 만든다. 같은 클립을 두 곳에서 동시에 재생할 때 쓴다.
 */
export async function loadClip(id, options = {}) {
  const info = clipInfo(id);
  const withVideo = options.video !== false;
  const create = async () => new Clip(info, await loadReplay(info), withVideo ? createVideo(info.video) : null);
  if (options.shared === false) return create();
  return remember(shared, `${id}|${withVideo}`, create);
}
