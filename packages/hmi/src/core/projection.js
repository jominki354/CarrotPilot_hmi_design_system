/*
 * 도로 좌표를 화면 좌표로 바꾼다. openpilot 의 계산을 그대로 옮긴 것이다.
 *   selfdrive/ui/onroad/augmented_road_view.py  _calc_frame_matrix
 *   selfdrive/ui/onroad/model_renderer.py       _map_to_screen
 *   selfdrive/ui/onroad/path_geometry.py        project_path
 *   common/transformations/{camera,orientation}.py
 */
import { clamp } from './number.js';

const multiply = (a, b) => a.map((row) => [0, 1, 2].map((c) => row[0] * b[0][c] + row[1] * b[1][c] + row[2] * b[2][c]));

/** Rz(yaw) · Ry(pitch) · Rx(roll) */
function rotation([roll, pitch, yaw]) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(roll), Math.sin(roll), Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw)];
  const rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]];
  const ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
  const rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
  return multiply(rz, multiply(ry, rx));
}

// 차 기준(앞·오른쪽·아래) → 카메라 기준(오른쪽·아래·앞)
const VIEW_FROM_DEVICE = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];

const CAMERAS = {
  ar: { road: { width: 1928, height: 1208, focal: 2648 }, wide: { width: 1928, height: 1208, focal: 567 } },
  os: { road: { width: 1344, height: 760, focal: 1141.5 }, wide: { width: 1344, height: 760, focal: 425.25 } },
};
function cameraFor(device, vehicle) {
  const sensor = String(vehicle?.roadSensor || '').toLowerCase();
  if (sensor === 'os04c10') return CAMERAS.os;
  if (sensor === 'ar0231' || sensor === 'ox03c10' || sensor === 'unknown') return CAMERAS.ar;
  return device === 'c4' ? CAMERAS.os : CAMERAS.ar;
}

/** 한계가 음수면 openpilot(numpy.clip)과 같이 늘 한계값이 된다 */
const clipOffset = (v, limit) => (limit < 0 ? limit : clamp(v, -limit, limit));

export class RoadProjection {
  constructor({ device, vehicle, calibration, content, speed, wide = false }) {
    const camera = cameraFor(device, vehicle)[wide ? 'wide' : 'road'];
    const calibrated = Array.isArray(calibration?.rpy) && calibration.rpy.length === 3 && calibration.rpy.every(Number.isFinite)
      && (calibration.status == null || calibration.status === 1 || calibration.status === 'calibrated');
    const rpy = calibrated ? calibration.rpy : [0, 0, 0];
    let calibrationMatrix = multiply(VIEW_FROM_DEVICE, rotation(rpy));
    if (wide && calibration?.wideFromDeviceEuler?.length === 3) {
      calibrationMatrix = multiply(VIEW_FROM_DEVICE, multiply(rotation(calibration.wideFromDeviceEuler), rotation(rpy)));
    }
    const cx = camera.width / 2;
    const cy = camera.height / 2;
    const transform = multiply([[camera.focal, 0, cx], [0, camera.focal, cy], [0, 0, 1]], calibrationMatrix);
    const zoom = device === 'c4'
      ? (wide ? 1.05 : clamp(0.8 + ((speed || 0) - 10) / 100, 0.8, 1))
      : (wide ? 2 : 1.1);

    const { x, y, w, h } = content;
    const margin = 5;
    const vanish = transform.map((row) => row[0] * 1000);
    let offsetX = 0;
    let offsetY = 0;
    if (Math.abs(vanish[2]) > 1e-6) {
      offsetX = clipOffset((vanish[0] / vanish[2] - cx) * zoom, cx * zoom - w / 2 - margin);
      offsetY = clipOffset((vanish[1] / vanish[2] - cy) * zoom + (device === 'c4' ? 20 : 0), cy * zoom - h / 2 - margin);
    }
    this.scale = { x: (zoom * 2 * cx) / w, y: (zoom * 2 * cy) / h, shiftX: (-offsetX / w) * 2, shiftY: (-offsetY / h) * 2 };
    this.matrix = multiply([
      [zoom, 0, w / 2 + x - offsetX - cx * zoom],
      [0, zoom, h / 2 + y - offsetY - cy * zoom],
      [0, 0, 1],
    ], transform);
    this.clip = { left: x - 500, top: y - 500, right: x + w + 500, bottom: y + h + 500 };
  }

  /** 카메라 영상을 놓을 자리 */
  videoRect(rect) {
    const w = rect.w * this.scale.x;
    const h = rect.h * this.scale.y;
    return { x: rect.x + (rect.w - w) / 2 + (this.scale.shiftX * rect.w) / 2, y: rect.y + (rect.h - h) / 2 + (this.scale.shiftY * rect.h) / 2, w, h };
  }

  _project(x, y, z) {
    const m = this.matrix;
    const depth = m[2][0] * x + m[2][1] * y + m[2][2] * z;
    if (!(Math.abs(depth) >= 1e-6)) return null;
    return { x: (m[0][0] * x + m[0][1] * y + m[0][2] * z) / depth, y: (m[1][0] * x + m[1][1] * y + m[1][2] * z) / depth };
  }

  _inside(p) {
    const c = this.clip;
    return p.x >= c.left && p.x <= c.right && p.y >= c.top && p.y <= c.bottom;
  }

  mapToScreen(x, y, z, clip = true) {
    const p = this._project(x, y, z);
    return p && (!clip || this._inside(p)) ? p : null;
  }

  /** 좌우 폭이 있는 띠. 왼쪽 변을 앞으로, 오른쪽 변을 되돌아오며 잇는다 */
  _band(points, sides) {
    const pairs = [];
    for (const point of points) {
      const x = +point[0];
      const y = +point[1];
      const z = +point[2];
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      const [leftY, rightY, lift] = sides(x);
      const left = this._project(x, y + leftY, z + lift);
      const right = this._project(x, y + rightY, z + lift);
      if (left && right && this._inside(left) && this._inside(right)) pairs.push([left, right]);
    }
    return [...pairs.map((p) => p[0]), ...pairs.reverse().map((p) => p[1])];
  }

  /** 차선처럼 폭이 일정한 띠. shift 만큼 옆으로 옮길 수 있다 */
  projectRibbon(line, halfWidth, { lift = 0, shift = 0, maxDistance }) {
    if (!line.length) return [];
    let last = 0;
    for (let i = 0; i < line.length; i++) if (+line[i][0] <= maxDistance) last = i; else break;
    const points = line.slice(0, last + 1);
    const next = line[last + 1];
    if (last > 0 && next && maxDistance >= 0) {
      const from = line[last];
      const t = (maxDistance - +from[0]) / (+next[0] - +from[0]);
      points.push([maxDistance, +from[1] + t * (+next[1] - +from[1]), +from[2] + t * (+next[2] - +from[2])]);
    }
    return this._band(points.filter((p) => +p[0] >= 0), () => [-halfWidth + shift, halfWidth + shift, lift]);
  }

  /** 경로. 높이에 따라 폭을 넓히는 openpilot 규칙을 따른다 */
  projectPath(line, width, lift) {
    const half = (clamp(Math.abs(lift), 0, 3) / 3 + 0.5) * width;
    return this._band(line, () => [-half, half, lift]);
  }

  /** 점선 조각마다 다각형 하나 */
  projectSegments(segments, halfWidth) {
    return segments.map((s) => this._band(s.filter((p) => +p[0] >= 0), () => [-halfWidth, halfWidth, 0])).filter((polygon) => polygon.length);
  }
}
