/*
 * 장면 하나를 되풀이해 재생한다. 영상이 시계이고, 화면은 기록과 같은 20 Hz 로 그린다.
 * 영상을 열 수 없으면 기록만으로 재생한다.
 */
import { loadClip } from '@carrot-hmi/scenes';

export class Player {
  clip = null;
  source = null;
  t = 0;

  #speed = 1;
  #playing = false;
  #opening = null;
  #target = null;
  #wanted = 0;
  #seeking = false;
  #drawn = null;

  constructor({ onFrame, onJump, onPlaying, onError }) {
    Object.assign(this, { onFrame, onJump, onPlaying, onError });
    const tick = () => {
      requestAnimationFrame(tick);
      if (this.#playing && !this.#seeking) this.#advance();
    };
    requestAnimationFrame(tick);
  }

  /** 여는 동안 다른 장면을 고르면 먼저 부른 쪽은 false 를 받는다. */
  async open(source, t, playing) {
    const opening = {};
    this.#opening = opening;
    this.clip?.pause();
    let clip = await loadClip(source.clip);
    try {
      await clip.seek(t);
    } catch (error) {
      console.warn(error);
      clip = await loadClip(source.clip, { video: false });
      await clip.seek(t);
    }
    if (this.#opening !== opening) return false;
    this.clip = clip;
    this.source = source;
    this.#target = null;
    this.#playing = playing;
    this.#show(t, true);
    this.#sync();
    return true;
  }

  toggle() {
    if (!this.clip) return;
    this.#playing = !this.#playing;
    this.#sync();
  }

  pause() {
    if (!this.#playing) return;
    this.#playing = false;
    this.#sync();
  }

  setSpeed(speed) {
    this.#speed = speed;
    if (this.#playing) this.#sync();
  }

  /** 막대를 끄는 동안에는 마지막 위치만 따라간다. */
  async seek(t, { jump = true } = {}) {
    const { source } = this;
    const last = source.end - 1 / this.clip.fps;
    this.#wanted = Math.min(last, Math.max(source.start, t));
    this.#target = { t: this.#wanted, jump };
    if (this.#seeking) return;
    this.#seeking = true;
    try {
      while (this.#target) {
        const { clip } = this;
        const target = this.#target;
        this.#target = null;
        await clip.seek(target.t);
        if (clip === this.clip) this.#show(target.t, target.jump);
      }
    } catch (error) {
      this.onError(error);
    } finally {
      this.#seeking = false;
    }
  }

  /** 한 프레임은 이어지는 움직임이므로 기억을 지우지 않는다. */
  step(direction) {
    const from = this.#seeking ? this.#wanted : this.t; // 옮기는 중에 또 누르면 거기서 이어 간다
    this.seek(from + direction / this.clip.fps, { jump: false });
  }

  #sync() {
    this.onPlaying(this.#playing);
    if (this.#playing) {
      this.clip.play(this.#speed).catch((error) => {
        if (error.name === 'AbortError') return; // 재생이 시작되기 전에 멈춘 경우
        this.#playing = false;
        this.onPlaying(false);
      });
    } else {
      this.clip.pause();
    }
  }

  #advance() {
    const { clip, source } = this;
    const { time } = clip;
    if (time >= source.end || clip.video?.ended) this.#restart();
    else if (time !== this.#drawn && time >= source.start) this.#show(time, false);
  }

  async #restart() {
    await this.seek(this.source.start);
    if (this.#playing) this.#sync();
  }

  #show(t, jump) {
    this.t = t;
    this.#drawn = t;
    if (jump) this.onJump();
    this.onFrame();
  }
}
