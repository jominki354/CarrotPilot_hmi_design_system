import { drawText, weight } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';

export const driveModeMeta = {
  id: 'drive-mode', name: '기어·주행모드', group: 'drive', devices: ['c3', 'c4'], tokens: ['drive-mode', 'speed-block'],
  summary: '맨 아랫줄의 기어(D)와 주행모드(연비·안전·일반·고속). 속도 이유와는 자리를 나눕니다.',
};

export function drawDriveMode(ui) {
  const { gear, mode } = layoutSpeedBlock(ui);
  drawText(ui, gear.text, gear.x, gear.y, { size: gear.size, weight: weight.value, color: ui.tokens('drive-mode').gear });
  if (mode) drawText(ui, mode.label, mode.x, mode.y, { size: mode.size, weight: weight.text, color: mode.color });
}
