import { drawText, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const driveModeMeta = {
  id: 'drive-mode', name: '기어·주행모드', group: 'drive', devices: ['c3', 'c4'], tokens: ['drive-mode', 'speed-block'],
  summary: '기어(D)와 주행모드(연비·안전·일반·고속). C3 는 주행모드가 차간 막대 옆에, 기어가 맨 아랫줄에 있고 C4 는 둘 다 맨 아랫줄에 있습니다.',
};

export function drawDriveMode(ui) {
  const { gear, mode } = layoutSpeedBlock(ui);
  drawText(ui, gear.text, gear.x, gear.y, { size: gear.size, weight: weight.value, color: ui.tokens('drive-mode').gear });
  if (mode) drawText(ui, mode.label, mode.x, mode.y, { size: mode.size, weight: weight.text, color: mode.color });
}
