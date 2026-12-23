/* C3 2160 × 1080 전체 화면 */
import { num } from '../core/number.js';
import { RoadProjection } from '../core/projection.js';
import { isFullAlert, speedLimit, trafficSignal } from '../core/state.js';
import { measureText, weight } from '../core/text.js';
import { drawCarrotMark } from '../drive/carrot-mark.js';
import { drawDriveMode } from '../drive/drive-mode.js';
import { drawGapBar } from '../drive/gap-bar.js';
import { drawSetSpeed } from '../drive/set-speed.js';
import { drawSpeed } from '../drive/speed.js';
import { drawSpeedReason } from '../drive/speed-reason.js';
import { drawStateGlow } from '../drive/state-glow.js';
import { drawJunctionBadge } from '../guide/junction-badge.js';
import { drawLaneGuide } from '../guide/lane-guide.js';
import { drawLaneMode } from '../guide/lane-mode.js';
import { drawSpeedLimit } from '../guide/speed-limit.js';
import { drawTrafficLight } from '../guide/traffic-light.js';
import { drawTurnGuide } from '../guide/turn-guide.js';
import { formatDistance } from '../core/format.js';
import { layoutLaneDock } from '../layout/lane-dock.js';
import { speedBlockAreas } from '../layout/speed-block.js';
import { drawCamera } from '../road/camera.js';
import { drawScrim } from '../road/scrim.js';
import { drawAlert, drawFullAlert } from '../safety/alert.js';
import { drawAutoSignal } from '../safety/auto-signal.js';
import { drawDriverMonitor } from '../safety/driver-monitor.js';
import { drawSideLight } from '../safety/side-light.js';
import { drawClock } from '../status/clock.js';
import { drawComputeBadge } from '../status/compute-badge.js';
import { drawDeviceStatus } from '../status/device-status.js';
import { drawLinkStatus } from '../status/link-status.js';
import { drawStandby } from '../status/standby.js';
import { drawTirePressure } from '../status/tire-pressure.js';
import { createRoadScene, drawRoad } from './road.js';

/** 도로 그림을 덜어낼 글자 자리 */
function hudAreas(ui) {
  const { ctx, frame, screen } = ui;
  if (isFullAlert(frame)) return [{ x: 380, y: 420, w: 1400, h: 250 }];
  const areas = speedBlockAreas(ui);
  const dock = layoutLaneDock(ui);
  const lane = ui.tokens('lane-guide');
  const sign = ui.tokens('speed-limit');
  const light = ui.tokens('traffic-light');
  const baseY = screen.height - screen.bottom;
  const limit = speedLimit(frame);
  let right = screen.width - screen.padX;
  if (dock.count) areas.push({ x: (screen.width - dock.width) / 2 - 6, y: screen.height - lane.bottom - lane.height - 4, w: dock.width + 12, h: 200 });
  if (frame.tbt) {
    const t = ui.tokens('turn-guide');
    const distance = frame.tbt.xDistToTurn > 0 ? measureText(ctx, formatDistance(frame.tbt.xDistToTurn), t.distanceSize, weight.value) + t.glyphGap : 0;
    const road = Math.min(t.maxWidth, measureText(ctx, frame.tbt.mainText || frame.tbt.roadName || '', t.roadSize, weight.text));
    const width = Math.max(distance, road, t.minWidth);
    areas.push({ x: right - width - 24, y: baseY - 236, w: width + 200, h: 420 });
    right -= width + t.gap;
  }
  if (trafficSignal(frame) && dock.count && frame.tbt) areas.push({ x: right - sign.radius - 40, y: baseY - (limit.camera ? light.liftOverCam : light.liftOverSign) - 84, w: 80, h: 168 });
  if (limit.camera) areas.push({ x: right - 146, y: baseY - 240, w: 148, h: 72 });
  return areas;
}

/** 카메라와 도로는 2100 × 1020 으로 계산하고 화면 가운데를 기준으로 키워 가장자리까지 채운다 */
function withRoadScale(ui, draw) {
  const { ctx, screen } = ui;
  const scale = screen.height / screen.viewHeight;
  ctx.save();
  ctx.translate(screen.width / 2, screen.height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-screen.width / 2, -screen.height / 2);
  draw(scale);
  ctx.restore();
}

const WIDE_CAMERA_BELOW = 10; // m/s

export function drawC3(ui, layer) {
  const { frame, screen, options } = ui;
  if (!frame.started) { layer('standby', () => drawStandby(ui)); return; }
  const view = { x: screen.viewX, y: screen.viewY, w: screen.viewWidth, h: screen.viewHeight };
  const projection = new RoadProjection({
    device: 'c3', vehicle: options.vehicle, calibration: frame.calib, content: view, speed: frame.vEgoMps,
    wide: !!frame.experimentalMode && num(frame.vEgoMps) < WIDE_CAMERA_BELOW,
  });
  withRoadScale(ui, () => layer('camera', () => drawCamera(ui, projection, { x: 0, y: 0, w: screen.width, h: screen.height })));
  layer('scrim', () => drawScrim(ui, screen.width, screen.height));
  withRoadScale(ui, (scale) => drawRoad(ui, createRoadScene(ui, { projection, view, scale, areas: options.only ? [] : hudAreas(ui) }), layer));
  if (isFullAlert(frame)) { layer('alert', () => drawFullAlert(ui, screen.width)); return; }

  // 빛은 글자 아래에 깔아 글자색이 물들지 않게 한다
  layer('state-glow', () => drawStateGlow(ui));
  layer('side-light', () => drawSideLight(ui, screen.width, screen.height));

  layer('clock', () => drawClock(ui));
  layer('carrot-mark', () => drawCarrotMark(ui));
  layer('tire-pressure', () => drawTirePressure(ui));
  layer('device-status', () => drawDeviceStatus(ui));
  layer('link-status', () => drawLinkStatus(ui));
  layer('compute-badge', () => drawComputeBadge(ui));

  layer('junction-badge', () => drawJunctionBadge(ui));
  layer('driver-monitor', () => drawDriverMonitor(ui));
  layer('speed', () => drawSpeed(ui));
  layer('set-speed', () => drawSetSpeed(ui));
  layer('speed-reason', () => drawSpeedReason(ui));
  layer('drive-mode', () => drawDriveMode(ui));
  layer('gap-bar', () => drawGapBar(ui));

  layer('lane-mode', () => drawLaneMode(ui));
  layer('lane-guide', () => drawLaneGuide(ui));
  layer('turn-guide', () => drawTurnGuide(ui));
  layer('speed-limit', () => drawSpeedLimit(ui));
  layer('traffic-light', () => drawTrafficLight(ui));

  layer('alert', () => drawAlert(ui));
  layer('auto-signal', () => drawAutoSignal(ui));
}
