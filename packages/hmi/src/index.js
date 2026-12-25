/*
 * CarrotPilot 온로드 HMI.
 *   const hmi = createRenderer(canvas, { device: 'c3', locale: 'ko' });
 *   await hmi.ready;
 *   hmi.render(frame, { time, video, vehicle, params, epoch, only, hide });
 * 같은 frame 과 time 이면 늘 같은 그림이 나온다.
 */
import { loadFont } from '@carrot-hmi/brand';
import { layout } from '@carrot-hmi/tokens';
import { aheadFrame } from './core/ahead.js';
import { loadImages } from './core/images.js';
import { calmFrame } from './core/steady.js';
import { clearTextCache } from './core/text.js';
import { createUi } from './core/ui.js';
import { components, groups } from './meta.js';
import { installCameraFilters } from './road/camera.js';
import { drawC3 } from './screens/c3.js';
import { drawC4 } from './screens/c4.js';

export { components, groups };
export { locales } from './core/words.js';
export { RoadProjection } from './core/projection.js';

const SCREENS = { c3: drawC3, c4: drawC4 };
export const devices = Object.keys(SCREENS);

const ids = new Set(components.map((c) => c.id));
function toSet(list) {
  if (!list) return null;
  for (const id of list) if (!ids.has(id)) throw new Error(`없는 컴포넌트입니다: ${id}`);
  return new Set(list);
}

/**
 * 기록을 이어서 재생할 때 render 앞에 둔다. 도로 위 선과 앞차의 잔떨림을 줄이고 커브와 끼어들기 값을 만든다. 기기에서는 값을 읽는 쪽이 한다.
 *   const steady = createSteadier();
 *   hmi.render(steady(frame, epoch), { epoch, ... });
 */
export function createSteadier() {
  let memory = {};
  let epoch;
  return (frame, now) => {
    if (now !== epoch) { epoch = now; memory = {}; }
    return calmFrame(memory, aheadFrame(memory, frame, frame.t), frame.t);
  };
}

export function createRenderer(canvas, { device = 'c3', locale = 'ko' } = {}) {
  const draw = SCREENS[device];
  if (!draw) throw new Error(`없는 화면입니다: ${device}`);
  const ctx = canvas.getContext('2d');
  const { width, height } = layout[device];
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  installCameraFilters();

  let memory = {};
  let epoch;
  return {
    device,
    width,
    height,
    ready: Promise.all([loadFont().then(clearTextCache), loadImages()]).then(() => {}),
    /** 움직임 기억을 지운다. 장면을 바꾸거나 되감을 때 쓴다 */
    reset() { memory = {}; },
    /**
     * @param {object} frame 지금 차 상태
     * @param {{time:number, video?:CanvasImageSource, vehicle?:object, params?:object, clock?:object, epoch?:unknown, only?:string[], hide?:string[]}} options
     */
    render(frame, options = {}) {
      if (options.epoch !== epoch) { epoch = options.epoch; memory = {}; }
      const only = toSet(options.only);
      const hide = toSet(options.hide);
      const ui = createUi({ ctx, device, locale, frame, time: options.time || 0, memory, options: { ...options, video: options.video || options.image } });
      // alpha 는 알림 카드에 자리를 내준 정도. 다 비켰으면 그리지 않는다
      const layer = (id, paint, alpha = 1) => {
        if ((only && !only.has(id)) || hide?.has(id) || alpha < 0.01) return;
        ctx.save();
        ctx.globalAlpha *= alpha;
        paint();
        ctx.restore();
      };
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = ui.color.canvas;
      ctx.fillRect(0, 0, width, height);
      draw(ui, layer);
      ctx.restore();
    },
  };
}
