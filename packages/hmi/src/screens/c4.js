/* C4 536 × 240 전체 화면. 왼쪽 476 은 도로와 글자, 오른쪽 60 은 레거시 그대로 */
import { RoadProjection } from '../core/projection.js';
import { measureText, weight } from '../core/text.js';
import { drawCarrotMark } from '../drive/carrot-mark.js';
import { drawDriveMode } from '../drive/drive-mode.js';
import { drawGapBar } from '../drive/gap-bar.js';
import { drawSetSpeed } from '../drive/set-speed.js';
import { drawSpeed } from '../drive/speed.js';
import { drawSpeedReason } from '../drive/speed-reason.js';
import { drawSpeedLimit } from '../guide/speed-limit.js';
import { drawTurnGuide } from '../guide/turn-guide.js';
import { layoutNoticeCards } from '../layout/notice-cards.js';
import { speedBlockAreas } from '../layout/speed-block.js';
import { drawCamera } from '../road/camera.js';
import { drawPhaseOnScreen, phaseText, phaseX } from '../road/phase-label.js';
import { drawScrim } from '../road/scrim.js';
import { drawAlert, drawAlertFrame } from '../safety/alert.js';
import { drawAutoSignal } from '../safety/auto-signal.js';
import { drawDriverMonitor } from '../safety/driver-monitor.js';
import { drawSideLight } from '../safety/side-light.js';
import { drawClock } from '../status/clock.js';
import { drawComputeBadge } from '../status/compute-badge.js';
import { drawDeviceStatus } from '../status/device-status.js';
import { drawLinkStatus } from '../status/link-status.js';
import { drawSideColumn } from '../status/side-column.js';
import { drawStandby } from '../status/standby.js';
import { createRoadScene, drawRoad } from './road.js';

function hudAreas(ui) {
  const { frame, screen: { contentWidth, height } } = ui;
  const areas = speedBlockAreas(ui);
  if (frame.tbt?.xDistToTurn > 0) areas.push({ x: contentWidth - 140, y: height - 104, w: 180, h: 150 });
  const label = phaseText(ui);
  const labelT = ui.tokens('phase-label');
  if (label) {
    const w = measureText(ui.ctx, label.text, labelT.size, weight.value) + 16;
    areas.push({ x: phaseX(ui) - w / 2, y: labelT.y - labelT.size, w, h: labelT.size * 1.2 });
  }
  return areas;
}

function drawBody(ui, layer) {
  const { frame, screen, options } = ui;
  const { contentWidth: width, height } = screen;
  const view = { x: 0, y: 0, w: width, h: height };
  const projection = new RoadProjection({ device: 'c4', vehicle: options.vehicle, calibration: frame.calib, content: view, speed: frame.vEgoMps });
  layer('camera', () => drawCamera(ui, projection, view));
  layer('scrim', () => drawScrim(ui, width, height));
  drawRoad(ui, createRoadScene(ui, { projection, view, scale: 1, areas: options.only ? [] : hudAreas(ui) }), layer);
  // 큰 카드가 뜨면 위쪽 절반이 비킨다. 속도, 주행 모드, 차간 단계, 회전 안내는 남는다. 두 줄로 길어진 드문 경고에만 속도도 비킨다
  const cards = layoutNoticeCards(ui);
  const upper = 1 - cards.above;
  layer('side-light', () => drawSideLight(ui, width, height), 1 - cards.full);
  layer('alert', () => drawAlertFrame(ui, width));
  layer('carrot-mark', () => drawCarrotMark(ui), upper);
  layer('clock', () => drawClock(ui), upper);
  layer('device-status', () => drawDeviceStatus(ui), upper);
  layer('compute-badge', () => drawComputeBadge(ui), upper);
  layer('link-status', () => drawLinkStatus(ui), upper);
  layer('speed-limit', () => drawSpeedLimit(ui), upper);
  layer('set-speed', () => drawSetSpeed(ui), upper); // 바뀐 순간의 빛이 옆의 글자를 덮지 않게 먼저 그린다
  layer('speed', () => drawSpeed(ui), 1 - cards.deep);
  layer('speed-reason', () => drawSpeedReason(ui), upper);
  layer('drive-mode', () => drawDriveMode(ui));
  layer('gap-bar', () => drawGapBar(ui));
  layer('phase-label', () => drawPhaseOnScreen(ui), upper);
  layer('driver-monitor', () => drawDriverMonitor(ui), upper);
  layer('turn-guide', () => drawTurnGuide(ui));
  layer('auto-signal', () => drawAutoSignal(ui));
  layer('alert', () => drawAlert(ui));
}

export function drawC4(ui, layer) {
  if (ui.frame.started) drawBody(ui, layer);
  else layer('standby', () => drawStandby(ui));
  layer('side-column', () => drawSideColumn(ui));
}
