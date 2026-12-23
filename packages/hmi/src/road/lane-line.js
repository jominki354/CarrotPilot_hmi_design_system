import { alpha } from '../core/color.js';
import { dashSegments, farEnd, verticalRange } from '../core/geometry.js';
import { clamp, num } from '../core/number.js';
import { fillPolygon, linearFade } from '../core/shape.js';
import { driveState } from '../core/state.js';

export const laneLineMeta = {
  id: 'lane-line', name: '차선', group: 'road', devices: ['c3', 'c4'], tokens: ['lane-line'],
  summary: '모델이 본 네 줄의 차선. 실선·점선·겹선·노란선을 실제 도로와 같게 그립니다.',
};

/** 차선 종류 값: 20 이상 노랑, 끝자리 0 점선, 왼쪽만 끝자리 4 겹선. 옆 차로는 종류를 알 수 없어 흰 실선 */
function kindOf(frame, index) {
  const code = index === 1 ? Math.round(num(frame.leftLaneLine, -1)) : index === 2 ? Math.round(num(frame.rightLaneLine, -1)) : -1;
  const known = code >= 0;
  return { yellow: known && code >= 20, dashed: known && code % 10 === 0, double: index === 1 && known && code % 10 === 4 };
}

export function drawLaneLine(ui, scene) {
  const { ctx, frame } = ui;
  const { projection, lanes } = scene;
  const t = ui.tokens('lane-line');
  const path = ui.tokens('path');
  if (!(lanes[0]?.length > 1)) return;
  const farthest = clamp(farEnd(lanes[0]), 10, 95);
  const lockColor = frame.brakeLights ? path.brake : driveState(frame) === 'override' ? path.override : path.on;

  lanes.forEach((source, index) => {
    const probability = num(frame.laneLineProbs?.[index]);
    if (!source || source.length < 2 || probability < t.minProbability) return;
    const line = source.filter((p) => +p[0] >= t.nearDistance && +p[0] <= farthest);
    if (line.length < 2) return;
    const maxDistance = clamp(farEnd(line), 10, farthest);
    const ego = index === 1 || index === 2;
    const kind = kindOf(frame, index);
    const color = kind.yellow ? t.yellow : t.white;
    const half = !ego ? t.halfSide : kind.yellow ? t.halfEgoYellow : t.halfEgo;
    const strength = clamp((ego ? 1 : t.sideStrength) * (0.86 + 0.14 * probability), 0.78, 1) * t.strength;
    const ribbon = (width, shift = 0) => projection.projectRibbon(line, width, { shift, maxDistance });
    const paint = (polygon, { top, bottom }, ink, near) => {
      if (polygon.length < 3) return;
      fillPolygon(ctx, polygon, linearFade(ctx, 0, bottom, 0, top, [[0, alpha(ink, near)], [0.68, alpha(ink, near * t.mid)], [1, alpha(ink, t.far)]]));
    };

    if (ego && scene.laneMode) {
      const lock = ribbon(half * t.lockScale);
      paint(lock, verticalRange(lock), lockColor, t.lockAlpha);
    }
    if (kind.dashed) {
      const segments = dashSegments(line, maxDistance, { offset: t.dashOffset, dash: t.dash, gap: t.gap });
      for (const polygon of projection.projectSegments(segments, half * t.underScale)) fillPolygon(ctx, polygon, alpha(t.under, t.underAlpha));
      for (const polygon of projection.projectSegments(segments, half)) fillPolygon(ctx, polygon, alpha(color, strength));
      return;
    }
    const main = ribbon(half);
    if (main.length < 3) return;
    const range = verticalRange(main);
    paint(ribbon(half * t.underScale), range, t.under, ego ? t.underAlpha : t.underAlphaSide);
    paint(main, range, color, strength);
    if (kind.double) paint(ribbon(half, -t.doubleShift), range, color, strength * 0.98);
  });
}
