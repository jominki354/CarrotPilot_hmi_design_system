/* 컴포넌트 목록. 문서와 검사가 이 목록을 기준으로 삼는다 */
import { cameraMeta } from './road/camera.js';
import { scrimMeta } from './road/scrim.js';
import { roadEdgeMeta } from './road/road-edge.js';
import { laneLineMeta } from './road/lane-line.js';
import { pathMeta } from './road/path.js';
import { tireTrajectoryMeta } from './road/tire-trajectory.js';
import { curveWallMeta } from './road/curve-wall.js';
import { cutInMeta } from './road/cut-in.js';
import { leadBoxMeta } from './road/lead-box.js';
import { secondLeadMeta } from './road/second-lead.js';
import { radarTargetMeta } from './road/radar-target.js';
import { followLineMeta } from './road/follow-line.js';
import { stopConeMeta } from './road/stop-cone.js';
import { phaseLabelMeta } from './road/phase-label.js';
import { speedMeta } from './drive/speed.js';
import { setSpeedMeta } from './drive/set-speed.js';
import { speedReasonMeta } from './drive/speed-reason.js';
import { driveModeMeta } from './drive/drive-mode.js';
import { gapBarMeta } from './drive/gap-bar.js';
import { stateGlowMeta } from './drive/state-glow.js';
import { carrotMarkMeta } from './drive/carrot-mark.js';
import { laneGuideMeta } from './guide/lane-guide.js';
import { laneModeMeta } from './guide/lane-mode.js';
import { turnGuideMeta } from './guide/turn-guide.js';
import { speedLimitMeta } from './guide/speed-limit.js';
import { trafficLightMeta } from './guide/traffic-light.js';
import { junctionBadgeMeta } from './guide/junction-badge.js';
import { alertMeta } from './safety/alert.js';
import { autoSignalMeta } from './safety/auto-signal.js';
import { blindspotMeta } from './safety/blindspot.js';
import { sideLightMeta } from './safety/side-light.js';
import { driverMonitorMeta } from './safety/driver-monitor.js';
import { clockMeta } from './status/clock.js';
import { deviceStatusMeta } from './status/device-status.js';
import { linkStatusMeta } from './status/link-status.js';
import { tirePressureMeta } from './status/tire-pressure.js';
import { computeBadgeMeta } from './status/compute-badge.js';
import { sideColumnMeta } from './status/side-column.js';
import { standbyMeta } from './status/standby.js';

export const groups = [
  { id: 'road', name: '도로 위' },
  { id: 'drive', name: '주행' },
  { id: 'guide', name: '안내' },
  { id: 'safety', name: '안전' },
  { id: 'status', name: '상태' },
];

export const components = [
  [cameraMeta, 'road/camera.js'],
  [scrimMeta, 'road/scrim.js'],
  [roadEdgeMeta, 'road/road-edge.js'],
  [laneLineMeta, 'road/lane-line.js'],
  [pathMeta, 'road/path.js'],
  [tireTrajectoryMeta, 'road/tire-trajectory.js'],
  [curveWallMeta, 'road/curve-wall.js'],
  [cutInMeta, 'road/cut-in.js'],
  [leadBoxMeta, 'road/lead-box.js'],
  [secondLeadMeta, 'road/second-lead.js'],
  [radarTargetMeta, 'road/radar-target.js'],
  [followLineMeta, 'road/follow-line.js'],
  [stopConeMeta, 'road/stop-cone.js'],
  [phaseLabelMeta, 'road/phase-label.js'],
  [speedMeta, 'drive/speed.js'],
  [setSpeedMeta, 'drive/set-speed.js'],
  [speedReasonMeta, 'drive/speed-reason.js'],
  [driveModeMeta, 'drive/drive-mode.js'],
  [gapBarMeta, 'drive/gap-bar.js'],
  [stateGlowMeta, 'drive/state-glow.js'],
  [carrotMarkMeta, 'drive/carrot-mark.js'],
  [laneGuideMeta, 'guide/lane-guide.js'],
  [laneModeMeta, 'guide/lane-mode.js'],
  [turnGuideMeta, 'guide/turn-guide.js'],
  [speedLimitMeta, 'guide/speed-limit.js'],
  [trafficLightMeta, 'guide/traffic-light.js'],
  [junctionBadgeMeta, 'guide/junction-badge.js'],
  [alertMeta, 'safety/alert.js'],
  [autoSignalMeta, 'safety/auto-signal.js'],
  [blindspotMeta, 'safety/blindspot.js'],
  [sideLightMeta, 'safety/side-light.js'],
  [driverMonitorMeta, 'safety/driver-monitor.js'],
  [clockMeta, 'status/clock.js'],
  [deviceStatusMeta, 'status/device-status.js'],
  [linkStatusMeta, 'status/link-status.js'],
  [tirePressureMeta, 'status/tire-pressure.js'],
  [computeBadgeMeta, 'status/compute-badge.js'],
  [sideColumnMeta, 'status/side-column.js'],
  [standbyMeta, 'status/standby.js'],
].map(([meta, file]) => Object.freeze({ ...meta, status: 'stable', source: `packages/hmi/src/${file}` }));
