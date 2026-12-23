import { alpha } from '../core/color.js';
import { pointAt } from '../core/geometry.js';
import { clamp } from '../core/number.js';
import { strokeLine } from '../core/shape.js';
import { drawText, measureText, weight } from '../core/text.js';
import { layoutLaneDock } from '../layout/lane-dock.js';

export const followLineMeta = {
  id: 'follow-line', name: 'TF', group: 'road', devices: ['c3'], tokens: ['follow-line'],
  summary: '유지하려는 앞차 거리를 도로 위에 가로선으로 긋습니다. 앞차 박스와 겹치면 물러납니다.',
};

/** 차체가 흔들려도 선이 떨리지 않게, 크게 벗어났을 때만 천천히 옮긴다 */
function holdStill(ui, x, y, band) {
  const { memory, time } = ui;
  const m = memory.followLine;
  const off = m ? Math.hypot(x - m.x, y - m.y) : 0;
  if (!m || Math.abs(time - m.time) > 0.35 || time < m.time || off > band * 6) return (memory.followLine = { x, y, time, moving: false });
  if (off > band) m.moving = true;
  else if (off < 3) m.moving = false;
  if (m.moving && time > m.time) { m.x += (x - m.x) * 0.12; m.y += (y - m.y) * 0.12; }
  m.time = time;
  return m;
}

export function drawFollowLine(ui, scene) {
  const { ctx, frame, big } = ui;
  const { path, projection, view, lead, cone } = scene;
  if (!big || !(frame.tFollowM > 2) || path.length < 2) return;
  const t = ui.tokens('follow-line');
  const { lift } = ui.tokens('path');
  const distance = clamp(+frame.tFollowM, 2, 100);
  const p = pointAt(path, distance);
  const a = projection.mapToScreen(distance, p.y - t.half, p.z + lift);
  const b = projection.mapToScreen(distance, p.y + t.half, p.z + lift);
  if (!a || !b) return;
  const { x, y } = holdStill(ui, (a.x + b.x) / 2, (a.y + b.y) / 2, t.hold);
  const half = Math.abs(b.x - a.x) / 2;
  const leadY = lead.drawn ? lead.y : -Infinity;
  if (y >= leadY - 48 && y <= lead.textBottom + 34) return;

  const label = layoutLaneDock(ui).labelY - view.y - 20;
  const seen = clamp((Math.abs(y - label) - 44) / 44, 0, 1); // lanemode 글자와 겹치면 선이 옅어진다
  const line = (x0, x1) => {
    if (seen <= 0) return;
    if (cone && y > cone.top && y < cone.bottom && x0 < cone.left && x1 > cone.right) {
      if (Math.min(cone.left - x0, x1 - cone.right) > t.stroke * 3) { line(x0, cone.left); line(cone.right, x1); } // 토막만 남을 때는 콘에 맡긴다
      return;
    }
    const points = [{ x: x0, y }, { x: x1, y }];
    strokeLine(ctx, points, alpha(t.under, t.underAlpha * seen), t.underStroke);
    strokeLine(ctx, points, alpha(t.color, t.alpha * seen), t.stroke);
  };
  const size = t.size / scene.scale;
  const text = `TF ${Math.round(distance)}`;
  const width = measureText(ctx, text, size, weight.text) + 24;
  const onCone = cone && y > cone.top && y < cone.bottom && x + width / 2 > cone.left && x - width / 2 < cone.right;
  const roomy = !onCone && half * 2 > width + 60 && y < view.h - 120 && (y < leadY - 70 || y > lead.textBottom + 34);
  if (!roomy) { line(x - half, x + half); return; }
  line(x - half, x - width / 2);
  line(x + width / 2, x + half);
  drawText(ui, text, x, y + size * 0.36, { size, color: t.color, align: 'center' });
}
