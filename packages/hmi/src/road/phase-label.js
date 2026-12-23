import { clamp, num } from '../core/number.js';
import { drawText, measureText, weight } from '../core/text.js';
import { topTextEnd } from '../layout/top-text.js';

export const phaseLabelMeta = {
  id: 'phase-label', name: '주행 상태 문구', group: 'road', devices: ['c3', 'c4'], tokens: ['phase-label'],
  summary: 'AUTOHOLD, Signal Ready, E2E주행중처럼 지금 무엇을 하는지 한 줄로 적습니다.',
};

/** 레거시와 같은 문구와 같은 우선순위 */
export function phaseText(ui) {
  const { frame, big } = ui;
  const t = ui.tokens('phase-label');
  if (frame.brakeHoldActive) return { text: 'AUTOHOLD', color: t.color };
  if (frame.softHoldActive) return { text: 'SOFTHOLD', color: t.color };
  if (!big) return null;
  if (frame.carrotCruise) return { text: 'CARROT', color: t.color };
  const state = Math.round(num(frame.xState));
  if (state === 3 || state === 5) {
    const lost = num(frame.vEgoMps) < 1 && num(frame.longTrafficState, num(frame.trafficState)) >= 1000;
    return { text: lost ? 'Signal Error' : frame.speedKph < 2 ? 'Signal Ready' : 'Signal slowing', color: t.caution };
  }
  if (state === 4) return { text: 'E2E주행중', color: t.color };
  if (state === 6) return { text: '신호 감속 준비', color: t.caution };
  return null;
}

/** C3: 앞차가 있으면 박스 안쪽 거리 위에, 없으면 도로 가운데에 */
export function drawPhaseOnRoad(ui, scene) {
  if (!ui.big) return;
  const label = phaseText(ui);
  if (!label || scene.path.length < 3) return;
  const t = ui.tokens('phase-label');
  const { view, lead } = scene;
  const style = { size: t.size, color: label.color, align: 'center' };
  if (!lead.drawn) {
    drawText(ui, label.text, view.x + view.w / 2, t.restY, { ...style, weight: weight.value });
    return;
  }
  const tooWide = measureText(ui.ctx, label.text, t.size, weight.text) > lead.half * 2 - 40;
  const y = tooWide && lead.top - 80 > topTextEnd(ui) ? lead.top - 24 : lead.y - lead.size * 0.5 - 22;
  drawText(ui, label.text, clamp(lead.x, 420, view.w - 420), y, style);
}

/** C4: 앞차 박스가 있으면 그 가운데, 없으면 화면 가운데 */
export function phaseX(ui) {
  const box = ui.memory.leadBox;
  const lead = ui.frame.leadOne;
  const present = box && lead && lead.status !== false && Math.abs(ui.time - box.time) < 0.35;
  return present ? box.x : ui.screen.contentWidth / 2;
}

/** 정차 유지 문구만 띄운다 */
export function drawPhaseOnScreen(ui) {
  const label = phaseText(ui);
  if (ui.big || !label) return;
  const t = ui.tokens('phase-label');
  drawText(ui, label.text, phaseX(ui), t.y, { size: t.size, weight: weight.value, color: label.color, align: 'center' });
}
