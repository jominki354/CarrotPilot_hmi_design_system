/*
 * 앞차 박스의 자리. 노면 요철에는 움직이지 않고 차가 실제로 움직일 때만 따라간다.
 * 네 변은 늘 온전하다: 글자나 표지판과 부딪히면 자르지 않고 박스를 옮기거나 줄인다.
 */
import { pointAt } from '../core/geometry.js';
import { clamp, mix, num } from '../core/number.js';
import { digitWidth, weight } from '../core/text.js';
import { layoutLaneDock } from '../layout/lane-dock.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';
import { topTextEnd } from '../layout/top-text.js';

/** 카메라에 보이는 차 뒷면. 아주 가까워도 화면 안에 머문다 */
export function projectLead(ui, scene, lead, t) {
  const { path, projection, view } = scene;
  const distance = num(lead.dRel, null);
  const p = pointAt(path, distance);
  const side = -num(lead.yRel);
  const left = projection.mapToScreen(distance, side - t.carHalf, p.z + t.lift);
  const right = projection.mapToScreen(distance, side + t.carHalf, p.z + t.lift);
  if (!left || !right) return null;
  const maxX = t.maxX ?? view.w - t.maxInset;
  const maxY = t.maxY ?? view.h - t.maxInsetY;
  const x = clamp((left.x + right.x) / 2, t.minX, maxX);
  const y = clamp((left.y + right.y) / 2, t.minY, maxY);
  const half = clamp(Math.abs(right.x - left.x) / 2, t.minHalf, t.maxHalf);
  return { distance, x, y, half, top: clamp(y - half * t.ratio, t.minTop, y - t.minHeight) };
}

/** C4 왼쪽 숫자가 끝나는 자리 */
export function compactTextEnds(ui) {
  const { ctx } = ui;
  const { speed, setSpeed, reason, gear, mode, gap, slots } = layoutSpeedBlock(ui);
  const t = ui.tokens('speed');
  const reserved = slots === 3 ? 3 * digitWidth(ctx, t.sizeWide, weight.value) : 2 * digitWidth(ctx, t.size, weight.value);
  const end = (e) => (e ? e.x + e.w : 0);
  const upper = Math.max(speed.x + reserved - 4, end(setSpeed), end(reason)) + 9;
  return { upper, all: Math.max(upper, end(speed) + 9, end(gear) + 9, end(mode) + 9, end(gap) + 9) };
}

/** 글자와 표지판을 피해 앉힌 자리 */
function fitBox(ui, scene, raw, t) {
  if (ui.big) {
    const bleed = scene.scale;
    const y = Math.min(raw.y, layoutLaneDock(ui).count ? scene.view.h - t.floorOverLanes : t.floor);
    const center = ui.screen.height / 2;
    const limit = (topTextEnd(ui) - center) / bleed + center;
    return { x: raw.x, y, half: raw.half, top: Math.min(y - t.minHeight, Math.max(limit, y - Math.max(t.minHeight, raw.half * t.ratio))) };
  }
  const right = scene.view.w - t.rightInset;
  const y = Math.min(raw.y, t.floor);
  const x0 = clamp(raw.x - raw.half, scene.compact.upper, right - t.minWidth);
  const x1 = clamp(raw.x + raw.half, x0 + t.minWidth, right);
  return { x: (x0 + x1) / 2, y, half: (x1 - x0) / 2, top: Math.min(y - t.minHeight, Math.max(t.minTop, raw.top - raw.y + y)) };
}

/** 프레임마다 조금씩 따라가 추정값의 떨림을 없앤다 */
function smooth(ui, raw, t) {
  const { memory, time } = ui;
  const m = memory.leadSmooth;
  const dt = m ? time - m.time : 9;
  if (!m || dt < -0.02 || dt > 0.35 || Math.abs(raw.distance - m.distance) > 8) return (memory.leadSmooth = { ...raw, time });
  if (dt < 0.0005) return m;
  const next = { distance: raw.distance, time };
  for (const key of ['x', 'y', 'half', 'top']) next[key] = mix(m[key], raw[key], t.smoothing);
  return (memory.leadSmooth = next);
}

/** 정해 둔 폭 안의 흔들림은 무시하고 벗어난 만큼만 천천히 옮긴다 */
function settle(ui, want, t) {
  const { memory, time } = ui;
  const box = memory.leadBox;
  if (!box || time < box.time || time - box.time > 0.35 || Math.abs(want.y - box.y) > t.snapY || Math.abs(want.x - box.x) > t.snapX) {
    memory.leadBox = { ...want, time };
  } else if (time > box.time) {
    const ease = (from, to, band) => (Math.abs(to - from) > band ? from + (to - from - Math.sign(to - from) * band) * 0.16 : from);
    memory.leadBox = { x: ease(box.x, want.x, t.bandX), y: ease(box.y, want.y, t.bandY), half: ease(box.half, want.half, t.bandW), top: ease(box.top, want.top, t.bandY), time };
  }
  return memory.leadBox;
}

export function leadBox(ui, scene, t) {
  const raw = projectLead(ui, scene, ui.frame.leadOne, t);
  return raw && settle(ui, fitBox(ui, scene, smooth(ui, raw, t), t), t);
}

/** 앞차 박스 안의 도로 그림을 비울 자리 (캔버스 px) */
export function leadHole(ui, scene) {
  const lead = ui.frame.leadOne;
  const t = ui.tokens('lead-box');
  const distance = lead && lead.status !== false ? num(lead.dRel, null) : null;
  if (scene.yielding || distance === null || distance <= t.minDistance) return [];
  let box = ui.memory.leadBox;
  if (!box || ui.time < box.time || ui.time - box.time > 0.35) {
    const raw = projectLead(ui, scene, lead, t);
    if (!raw) return [];
    box = fitBox(ui, scene, raw, t);
  }
  const m = ui.ctx.getTransform();
  return [{ x: (box.x - box.half) * m.a + m.e, y: box.top * m.d + m.f, w: box.half * 2 * m.a, h: (box.y - box.top) * m.d, r: t.radius * m.a }];
}
