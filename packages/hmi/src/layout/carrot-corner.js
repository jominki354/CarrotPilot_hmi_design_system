/* C3 오른쪽 위. 공기압이 있으면 당근이 숫자 폭만큼 안쪽으로 들어온다 */
import { showsTirePressure } from '../core/state.js';

export function layoutCarrotCorner(ui) {
  const mark = ui.tokens('carrot-mark');
  const tires = ui.tokens('tire-pressure');
  const pressure = showsTirePressure(ui.frame);
  const x = ui.screen.width - ui.screen.padX - (pressure ? tires.reserve : 0) - mark.size / 2;
  return { x, y: mark.centerY, pressure, leftEdge: x - mark.size / 2 - (pressure ? tires.leftReserve : mark.gap) };
}
