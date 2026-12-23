import { alpha } from '../core/color.js';
import { getImage, getTinted } from '../core/images.js';
import { num } from '../core/number.js';
import { layoutCarrotCorner } from '../layout/carrot-corner.js';
import { steerLoad } from './steer-load.js';

export const carrotMarkMeta = {
  id: 'carrot-mark', name: '당근', group: 'drive', devices: ['c3', 'c4'], tokens: ['carrot-mark'],
  summary: 'C3 는 당근 얼굴, C4 는 조향각만큼 도는 핸들. 켤 수 없을 때는 옅어집니다.',
};

function drawFace(ui, t) {
  const { ctx, frame } = ui;
  const image = getImage(frame.experimentalMode ? 'experimental' : 'carrot');
  if (!image) return;
  const { x, y } = layoutCarrotCorner(ui);
  ctx.save();
  ctx.shadowColor = alpha(t.under, t.shadowAlpha);
  ctx.shadowBlur = t.shadowBlur;
  ctx.shadowOffsetY = t.shadowY;
  ctx.globalAlpha *= frame.engageable || frame.engaged || frame.experimentalMode ? 1 : t.dimAlpha;
  ctx.drawImage(image, x - t.size / 2, y - t.size / 2, t.size, t.size);
  ctx.restore();
}

/** 핸들 테두리 = 조향, 양옆 차선 두 줄 = lanemode. 차선은 돌지 않는다 */
function drawWheel(ui, t) {
  const { ctx, frame } = ui;
  const load = steerLoad(ui);
  const critical = frame.alert && (frame.alert.visual === 1 || String(frame.alert.type || '').includes('steerRequired'));
  const color = !frame.latActive ? t.off : Math.abs(load) > t.limitAt ? t.limit : t.on;
  const put = (name, tint, w, h) => {
    const under = getTinted(name, t.under);
    const top = tint ? getTinted(name, tint) : getImage(name);
    if (!under || !top) return;
    ctx.save();
    ctx.globalAlpha *= t.underAlpha;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.drawImage(under, -w / 2 + dx * t.underOffset, -h / 2 + dy * t.underOffset, w, h);
    ctx.restore();
    ctx.drawImage(top, -w / 2, -h / 2, w, h);
  };
  ctx.save();
  ctx.translate(t.centerX, t.centerY);
  if (frame.activeLaneLine && !critical) {
    ctx.save();
    ctx.translate(0, -t.size * t.laneLift);
    put('carrotWheelLane', color, t.size * 2, t.size);
    ctx.restore();
  }
  ctx.rotate((-num(frame.steeringAngleDeg) * Math.PI) / 180);
  if (critical) {
    put('carrotWheelCritical', null, t.size, t.size);
  } else {
    put('carrotWheel', color, t.size, t.size);
    const cap = getImage('carrotWheelCap');
    if (cap) ctx.drawImage(cap, -t.size / 2, -t.size / 2, t.size, t.size);
  }
  ctx.restore();
}

export function drawCarrotMark(ui) {
  const t = ui.tokens('carrot-mark');
  if (ui.big) drawFace(ui, t);
  else drawWheel(ui, t);
}
