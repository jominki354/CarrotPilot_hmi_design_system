import { pointAt } from '../core/geometry.js';
import { num } from '../core/number.js';
import { drawText, weight } from '../core/text.js';

export const radarTargetMeta = {
  id: 'radar-target', name: '레이더 표시', group: 'road', devices: ['c3', 'c4'], tokens: ['radar-target'],
  summary: '레이더가 잡은 주변 차의 속도와 거리를 차 지붕 위에 작게 적습니다. 서로 겹쳐도 옮기지 않아 어느 차의 숫자인지 바로 압니다.',
};

function visibleTargets(ui, scene, t) {
  const { frame } = ui;
  const { lanes, path, projection, view } = scene;
  const ground = lanes[2]?.length > 1 ? lanes[2] : path;
  const lift = ground === path ? 1.22 : 0; // 차선 점은 이미 도로 바닥 높이다
  const lead = frame.leadOne && frame.leadOne.status !== false ? frame.leadOne : null;
  const out = [];
  for (const target of frame.radarLeads) {
    const distance = num(target?.dRel);
    if (!target || target.status === false || distance <= 2.5 || distance > 110) continue;
    if (lead && Math.abs(num(lead.dRel, -99) - distance) < 4.5 && Math.abs(num(lead.yRel, -99) - num(target.yRel)) < 1.5) continue; // 앞차 박스와 같은 차
    const still = Math.hypot(num(target.vLead), num(target.vLat)) <= t.stillSpeed;
    const at = projection.mapToScreen(distance, -num(target.yRel), pointAt(ground, distance).z + lift - (still ? t.stillHeight : t.carHeight));
    if (!at) continue;
    if (at.x >= view.x && at.x <= view.x + view.w && at.y >= view.y && at.y <= view.y + view.h) out.push({ target, distance, still, at });
  }
  return out.sort((a, b) => b.distance - a.distance); // 겹치면 가까운 차가 위에 온다
}

export function drawRadarTarget(ui, scene) {
  const { frame, big } = ui;
  const mode = Math.round(num(frame.showRadarInfo));
  if (mode <= 0 || !frame.radarLeads?.length) return;
  const t = ui.tokens('radar-target');
  for (const { target, distance, still, at } of visibleTargets(ui, scene, t)) {
    if (still && big && mode < 3) continue;
    const speed = num(target.vLead);
    const oncoming = !still && speed < 0;
    const color = oncoming ? t.oncoming : !still && speed < frame.vEgoMps - t.closing ? t.caution : t.color;
    const kph = `${oncoming ? '-' : ''}${Math.round(Math.abs(speed * 3.6))}`;
    let bottom = at.y - t.above;
    if (big && !still && mode >= 2) {
      drawText(ui, `${Math.round(distance)}m`, at.x, bottom, { size: t.distanceSize, weight: weight.value, color: t.distance, align: 'center' });
      bottom -= t.line;
    }
    drawText(ui, still ? '*' : kph, at.x, bottom, { size: t.size, weight: weight.value, color, align: 'center' });
  }
}
