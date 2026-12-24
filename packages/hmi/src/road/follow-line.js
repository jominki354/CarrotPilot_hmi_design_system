import { alpha, mixColor } from '../core/color.js';
import { farEnd } from '../core/geometry.js';
import { phase, settled } from '../core/motion.js';
import { clamp } from '../core/number.js';
import { at, pathInk, sheet, smooth } from '../core/road-paint.js';
import { strokeLine } from '../core/shape.js';
import { drawText, measureText, weight } from '../core/text.js';
import { pathReach } from './path-surface.js';

export const followLineMeta = {
  id: 'follow-line', name: 'TF', group: 'road', devices: ['c3'], tokens: ['follow-line'],
  summary: '유지하려는 앞차 거리를 길을 가로지르는 선으로 긋고 가운데에 적습니다. 앞차 박스와 겹치면 물러납니다.',
};

const SAME = 0.8; // 숫자를 바꿀 만큼 달라지지 않은 차이 m
const RETURN = 24; // 물러난 뒤에는 이만큼 더 떨어져야 돌아온다
const GLOW_ROWS = 8;

/** 보여줄 목표 거리. 값이 한두 프레임씩 끊겨도 깜박이지 않고, 숫자는 정한 간격으로만 바뀐다 */
function followGoal(ui, t) {
  const { memory, time } = ui;
  const now = ui.frame.tFollowM > 2 ? +ui.frame.tFollowM : null;
  const on = settled(ui, 'follow', now !== null, (next) => (next ? t.showAfter : t.hideAfter) / 1000).value;
  const last = memory.followGoal;
  if (now === null) return last && { ...last, on };
  let { label, at: since } = last && time >= last.at ? last : { label: null, at: -99 };
  if (label === null || time - since >= t.interval / 1000 || Math.abs(now - label) > t.jump) {
    if (label === null || Math.abs(now - label) >= SAME) label = now;
    since = time;
  }
  memory.followGoal = { distance: now, label, at: since };
  return { ...memory.followGoal, on };
}

/** 선이 놓인 거리. 목표가 조금씩 바뀌어도 미끄러지듯 옮긴다. 길이 끝나는 곳을 넘지 않는다 */
function followPlace(ui, scene, distance) {
  const { memory, time } = ui;
  const want = clamp(distance, 4, Math.max(4, Math.min(farEnd(scene.path), pathReach(ui)) - 1));
  const m = memory.followPlace;
  if (!m || time < m.time || time - m.time > 0.35) return (memory.followPlace = { d: want, time, crowded: false });
  if (time > m.time) m.d += (want - m.d) * 0.1;
  m.time = time;
  return m;
}

/** 그 높이에 앞차 박스와 글자, 정지 콘, 화면 아래 글자가 없는지 */
function isFree({ lead, cone, view }, y, margin) {
  const besideLead = !lead.drawn || y > lead.textBottom + 30 + margin || y < lead.top - 20 - margin;
  return besideLead && !(cone && y > cone.top && y < cone.bottom) && y < view.y + view.h - 200;
}

export function drawFollowLine(ui, scene) {
  const { ctx, big } = ui;
  if (!big) return;
  const t = ui.tokens('follow-line');
  const goal = followGoal(ui, t);
  if (!goal || scene.path.length < 2) return;
  const place = followPlace(ui, scene, goal.distance);
  const { d } = place;
  const shown = phase(ui, 'followMark', goal.on).k;
  const [a, b] = [at(ui, scene, d, -t.half), at(ui, scene, d, t.half)];
  if (shown < 0.01 || !a || !b) return;
  const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const wide = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  place.crowded = !isFree(scene, y, place.crowded ? RETURN : 0);
  const free = phase(ui, 'followFree', !place.crowded).k;
  if (free < 0.01) return;

  const path = pathInk(ui, scene);
  const ink = mixColor(path, t.text, t.inkMix);
  const size = clamp(wide * t.textScale, t.textMin, t.textMax);
  const text = `TF ${Math.round(goal.label)}`;
  const gap = measureText(ctx, text, size, weight.text) / 2 + t.textGap;
  const roomy = phase(ui, 'followRoom', wide > gap * 2 + (place.roomy ? 40 : 56));
  place.roomy = roomy.on;
  const thick = clamp(t.strokeScale / d, t.strokeFar, t.strokeNear);
  ctx.save();
  ctx.globalAlpha *= shown * free;
  // 선 바로 앞 길에 옅은 빛을 깔아 선이 길과 이어져 보이게 한다
  const rows = Array.from({ length: GLOW_ROWS }, (_, i) => d * (1 - t.glowReach * (1 - i / (GLOW_ROWS - 1))));
  sheet(ui, scene, rows, () => [-t.half], () => [t.half], path, (v) => t.glowAlpha * smooth((v / d - 1) / t.glowReach + 1) ** 1.5);
  const along = (u) => ({ x: x + ((b.x - a.x) / wide) * u, y: y + ((b.y - a.y) / wide) * u }); // 선은 도로 기울기를 따라 눕는다
  const line = (from, to) => {
    strokeLine(ctx, [along(from), along(to)], alpha(t.under, t.underAlpha), thick + t.underGrow);
    strokeLine(ctx, [along(from), along(to)], ink, thick);
  };
  const edge = wide / 2 - 1;
  if (roomy.k < 0.02) line(-edge, edge);
  else {
    const inner = Math.min(gap * roomy.k, edge);
    line(-edge, -inner);
    line(inner, edge);
    drawText(ui, text, x, y + size * 0.36, { size, weight: weight.text, color: ink, align: 'center', alpha: roomy.k });
  }
  ctx.restore();
}
