/* C4 536 × 240 전체 화면. 왼쪽 476 은 도로와 글자, 오른쪽 60 은 레거시 그대로 */
import { RoadProjection } from '../core/projection.js';
import { isFullAlert } from '../core/state.js';
import { measureText, weight } from '../core/text.js';
import { drawCarrotMark } from '../drive/carrot-mark.js';
import { drawDriveMode } from '../drive/drive-mode.js';
import { drawGapBar } from '../drive/gap-bar.js';
import { drawSetSpeed } from '../drive/set-speed.js';
import { drawSpeed } from '../drive/speed.js';
import { drawSpeedReason } from '../drive/speed-reason.js';
import { drawSpeedLimit } from '../guide/speed-limit.js';
import { drawTurnGuide } from '../guide/turn-guide.js';
import { speedBlockAreas } from '../layout/speed-block.js';
import { drawCamera } from '../road/camera.js';
import { drawPhaseOnScreen, phaseText, phaseX } from '../road/phase-label.js';
import { drawScrim } from '../road/scrim.js';
import { drawAlert, drawFullAlert } from '../safety/alert.js';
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
  if (isFullAlert(frame)) return [{ x: 20, y: 66, w: contentWidth - 40, h: 126 }];
  if (frame.alert) return [];
  const areas = speedBlockAreas(ui);
  if (frame.tbt?.xDistToTurn > 0) areas.push({ x: contentWidth - 140, y: height - 104, w: 180, h: 150 });
  const centered = (text, x, y, size, h = 0) => {
    const w = measureText(ui.ctx, text, size, weight.value) + 16;
    areas.push({ x: x - w / 2, y: y - size, w, h: size * 1.2 + h });
  };
  const signal = ui.tokens('auto-signal');
  if (frame.indicator?.text1) centered(frame.indicator.text1, signal.x, signal.y, signal.size, frame.indicator.text2 ? signal.lineGap : 0);
  const label = phaseText(ui);
  const labelT = ui.tokens('phase-label');
  if (label) centered(label.text, phaseX(ui), labelT.y, labelT.size);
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
  if (isFullAlert(frame)) { layer('alert', () => drawFullAlert(ui, width)); return; }

  layer('side-light', () => drawSideLight(ui, width, height));
  layer('carrot-mark', () => drawCarrotMark(ui));
  layer('clock', () => drawClock(ui));
  layer('device-status', () => drawDeviceStatus(ui));
  layer('compute-badge', () => drawComputeBadge(ui));
  layer('link-status', () => drawLinkStatus(ui));
  if (frame.alert) { layer('alert', () => drawAlert(ui)); return; }

  layer('speed-limit', () => drawSpeedLimit(ui));
  layer('set-speed', () => drawSetSpeed(ui)); // 바뀐 순간의 빛이 옆의 글자를 덮지 않게 먼저 그린다
  layer('speed', () => drawSpeed(ui));
  layer('speed-reason', () => drawSpeedReason(ui));
  layer('drive-mode', () => drawDriveMode(ui));
  layer('gap-bar', () => drawGapBar(ui));
  layer('auto-signal', () => drawAutoSignal(ui));
  layer('phase-label', () => drawPhaseOnScreen(ui));
  layer('driver-monitor', () => drawDriverMonitor(ui));
  layer('turn-guide', () => drawTurnGuide(ui));
}

export function drawC4(ui, layer) {
  if (ui.frame.started) drawBody(ui, layer);
  else layer('standby', () => drawStandby(ui));
  layer('side-column', () => drawSideColumn(ui));
}
