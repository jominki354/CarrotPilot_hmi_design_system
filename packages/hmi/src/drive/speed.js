import { drawNumber, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const speedMeta = {
  id: 'speed', name: '현재속도', group: 'drive', devices: ['c3', 'c4'], tokens: ['speed', 'speed-block'],
  summary: '화면에서 가장 큰 숫자. 자리마다 폭이 같고, C3 에서는 오른쪽에 아무것도 없어 세 자리가 되어도 옆이 밀리지 않습니다.',
};

export function drawSpeed(ui) {
  const t = ui.tokens('speed');
  const { speed } = layoutSpeedBlock(ui);
  drawNumber(ui, speed.text, speed.x, speed.y, { size: speed.size, weight: weight.value, color: t.color, tracking: t.tracking, snug: ui.big });
}
