import { digitWidth, drawBadge, drawNumber, weight } from '../core/text.js';
import { layoutCarrotCorner } from '../layout/carrot-corner.js';

export const tirePressureMeta = {
  id: 'tire-pressure', name: '타이어 공기압', group: 'status', devices: ['c3'], tokens: ['tire-pressure'],
  summary: '당근을 차로 보고 네 바퀴 자리에 공기압을 적습니다. 낮은 바퀴만 빨간 판에 적습니다.',
};

export function drawTirePressure(ui) {
  const mark = ui.tokens('carrot-mark');
  const t = ui.tokens('tire-pressure');
  const corner = layoutCarrotCorner(ui);
  if (!corner.pressure) return;
  const { tpms } = ui.frame;
  const reach = mark.size / 2 + t.gap;
  for (const [wheel, side, dy] of [['fl', -1, t.topOffset], ['rl', -1, t.bottomOffset], ['fr', 1, t.topOffset], ['rr', 1, t.bottomOffset]]) {
    const v = tpms[wheel];
    const known = v != null && v >= t.min && v <= t.max;
    const [x, y] = [corner.x + side * reach, corner.y + dy];
    if (known && v < t.lowLimit) {
      // 두 자리 숫자가 서던 칸의 가운데
      drawBadge(ui, String(Math.round(v)), x + side * digitWidth(ui.ctx, t.size, weight.text), y, { size: t.size, align: 'center' });
      continue;
    }
    drawNumber(ui, known ? String(Math.round(v)) : '--', x, y, { size: t.size, color: known ? t.color : t.empty, align: side < 0 ? 'right' : 'left' });
  }
}
