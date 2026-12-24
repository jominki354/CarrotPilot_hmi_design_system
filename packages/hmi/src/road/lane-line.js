import { alpha } from '../core/color.js';
import { dashSegments, farEnd, verticalRange } from '../core/geometry.js';
import { settled } from '../core/motion.js';
import { clamp, num } from '../core/number.js';
import { fillPolygon, linearFade } from '../core/shape.js';
import { driveState } from '../core/state.js';

export const laneLineMeta = {
  id: 'lane-line', name: '차선', group: 'road', devices: ['c3', 'c4'], tokens: ['lane-line'],
  summary: '모델이 본 네 줄의 차선. 실선·점선·겹선과 흰·노랑·파랑을 실제 도로와 같게 그립니다.',
};

/**
 * 차선 종류 번호. 음수면 종류를 몰라 흰 실선이다.
 * 끝자리: 0 점선 · 1 실선 · 2 모름 · 3 도로 끝 · 4 겹선(안쪽 실선) · 5 겹선(안쪽 점선) · 6 겹선(안쪽 모름) · 7 점 표지 · 8 방호벽
 * 앞자리: 1 흰색 · 2 노란색 · 3 파란색(버스 전용차로)
 */
function kindOf(code) {
  const [type, tint] = code < 0 ? [1, 0] : [code % 10, Math.floor(code / 10)];
  return { ink: tint === 2 ? 'yellow' : tint === 3 ? 'blue' : 'white', dashed: type === 0 || type === 5, dots: type === 7, double: type >= 4 && type <= 6 };
}

/** 차선 하나. show 는 지금 보일 정도 */
function drawOne(ui, scene, { line, index, maxDistance, probability, code, show, lockColor }) {
  const { ctx } = ui;
  const { projection } = scene;
  const t = ui.tokens('lane-line');
  const ego = index === 1 || index === 2;
  const kind = kindOf(code);
  const half = !ego ? t.halfSide : kind.ink === 'white' ? t.halfEgo : t.halfEgoYellow;
  const color = { white: t.white, yellow: t.yellow, blue: t.blue }[kind.ink];
  const strength = clamp((ego ? 1 : t.sideStrength) * (0.86 + 0.14 * probability), 0.78, 1) * t.strength * show;
  const ribbon = (width, shift = 0) => projection.projectRibbon(line, width, { shift, maxDistance });
  const paint = (polygon, { top, bottom }, ink, near) => {
    if (polygon.length < 3) return;
    fillPolygon(ctx, polygon, linearFade(ctx, 0, bottom, 0, top, [[0, alpha(ink, near)], [0.68, alpha(ink, near * t.mid)], [1, alpha(ink, t.far * show)]]));
  };

  if (ego && scene.laneMode) {
    const lock = ribbon(half * t.lockScale);
    paint(lock, verticalRange(lock), lockColor, t.lockAlpha * show);
  }
  // 겹선의 바깥 줄은 늘 실선이고 내 차 반대쪽에 선다
  if (kind.double) {
    const outer = ribbon(half, index === 1 ? -t.doubleShift : t.doubleShift);
    paint(outer, verticalRange(outer), color, strength * 0.98);
  }
  if (kind.dashed || kind.dots) {
    const parts = kind.dots ? { offset: 0, dash: t.dot, gap: t.dotGap } : { offset: t.dashOffset, dash: t.dash, gap: t.gap };
    const segments = dashSegments(line, maxDistance, parts);
    for (const polygon of projection.projectSegments(segments, half * t.underScale)) fillPolygon(ctx, polygon, alpha(t.under, t.underAlpha * show));
    for (const polygon of projection.projectSegments(segments, half)) fillPolygon(ctx, polygon, alpha(color, strength));
    return;
  }
  const main = ribbon(half);
  if (main.length < 3) return;
  const range = verticalRange(main);
  paint(ribbon(half * t.underScale), range, t.under, (ego ? t.underAlpha : t.underAlphaSide) * show);
  paint(main, range, color, strength);
}

export function drawLaneLine(ui, scene) {
  const { frame } = ui;
  const { lanes } = scene;
  const t = ui.tokens('lane-line');
  const path = ui.tokens('path');
  if (!(lanes[0]?.length > 1)) return;
  const farthest = clamp(farEnd(lanes[0]), 10, 95);
  const lockColor = frame.brakeLights ? path.brake : driveState(frame) === 'override' ? path.override : path.on;
  const codes = [-1, frame.leftLaneLine, frame.rightLaneLine, -1].map((v) => Math.round(num(v, -1)));

  lanes.forEach((source, index) => {
    const probability = num(frame.laneLineProbs?.[index]);
    const shown = frame.laneShow?.[index] ?? (probability < t.minProbability ? 0 : 1);
    if (!source || source.length < 2 || shown <= 0) return;
    const line = source.filter((p) => +p[0] >= t.nearDistance && +p[0] <= farthest);
    if (line.length < 2) return;
    const lane = { line, index, maxDistance: clamp(farEnd(line), 10, farthest), probability, lockColor };
    // 종류가 바뀌면 옛 모양이 물러나며 새 모양이 나온다
    const { from, value, k } = settled(ui, `lane:${index}`, codes[index], () => 0, t.blend / 1000);
    if (k < 1) drawOne(ui, scene, { ...lane, code: from, show: shown * (1 - k) });
    if (k > 0) drawOne(ui, scene, { ...lane, code: value, show: shown * k });
  });
}
