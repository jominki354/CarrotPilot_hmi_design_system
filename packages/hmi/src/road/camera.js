import { num } from '../core/number.js';
import { driveState } from '../core/state.js';
import { component } from '@carrot-hmi/tokens';

export const cameraMeta = {
  id: 'camera', name: '카메라', group: 'road', devices: ['c3', 'c4'], tokens: ['camera'],
  summary: '화면의 바탕. 어두운 곳을 밝게 펴서 보여주고 어떤 표시도 이것을 가리지 않습니다.',
};

const FILTER_ID = 'carrot-hmi-camera';
/** 영상 밝기 곡선은 캔버스 기본 필터에 없어서 SVG 필터를 한 번 만들어 쓴다 */
export function installCameraFilters() {
  if (document.getElementById(FILTER_ID)) return;
  const { common, c4 } = component.camera;
  const each = (attributes) => ['R', 'G', 'B'].map((c) => `<feFunc${c} ${attributes}/>`).join('');
  const gamma = `<feComponentTransfer>${each(`type="gamma" amplitude="1" exponent="${common.gamma}" offset="0"`)}</feComponentTransfer>`;
  const contrast = `<feComponentTransfer>${each(`type="linear" slope="${c4.contrast}" intercept="${c4.contrastOffset}"`)}</feComponentTransfer>`;
  const holder = document.createElement('div');
  holder.innerHTML = `<svg id="${FILTER_ID}" width="0" height="0" aria-hidden="true" style="position:absolute">
    <filter id="${FILTER_ID}-c3" color-interpolation-filters="sRGB">${gamma}</filter>
    <filter id="${FILTER_ID}-c4" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="${c4.saturation}"/>${contrast}${gamma}</filter>
  </svg>`;
  document.body.append(holder.firstElementChild);
}

function filterFor(ui, t) {
  if (ui.big) return `url(#${FILTER_ID}-c3)`;
  return ['off', 'waiting'].includes(driveState(ui.frame)) ? `brightness(${t.idleBrightness})` : `url(#${FILTER_ID}-c4)`;
}

/** @param area 영상을 채울 자리 */
export function drawCamera(ui, projection, area) {
  const { ctx } = ui;
  const { video } = ui.options;
  const t = ui.tokens('camera');
  const width = num(video?.videoWidth || video?.naturalWidth || video?.width);
  const height = num(video?.videoHeight || video?.naturalHeight || video?.height);
  const ready = width > 0 && (video.readyState === undefined || video.readyState >= 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.w, area.h);
  ctx.clip();
  if (ready) {
    const to = projection.videoRect(area);
    ctx.filter = filterFor(ui, t);
    ctx.drawImage(video, 0, 0, width, height, to.x, to.y, to.w, to.h);
  } else {
    const gradient = ctx.createLinearGradient(0, 0, 0, area.h);
    gradient.addColorStop(0, ui.color.canvas);
    gradient.addColorStop(t.horizon, t.sky);
    gradient.addColorStop(t.horizon + 0.03, t.ground);
    gradient.addColorStop(1, ui.color.scrim);
    ctx.fillStyle = gradient;
    ctx.fillRect(area.x, area.y, area.w, area.h);
  }
  ctx.restore();
}
