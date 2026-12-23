/*
 * 주행 기록 파일(replay.json) 형식.
 *
 * 프레임 1200개를 그대로 쓰면 9 MB 가까이 되므로 두 가지로 줄인다. 값의 정밀도는 그대로다.
 *  - 일반 값: 첫 프레임은 전부, 다음 프레임부터는 바뀐 키만 `changes` 에 둔다.
 *  - 도로 모양(path·laneLines·roadEdges): x·y·z 를 따로 모으고, 0.01 m 단위 정수로 바꾼 뒤
 *    같은 순번 점의 직전 프레임 값과의 차이만 둔다. x 가 늘 같은 선은 `xFixed` 에 한 번만 둔다.
 *
 * {
 *   format, fps, duration,
 *   vehicle, params,
 *   first: { ...첫 프레임 },
 *   changes: [ { 바뀐 키 }, ... ],
 *   geometry: { path: LINE, laneLines: [LINE×4], roadEdges: [LINE×2] }
 * }
 * LINE = { count: 숫자 | 숫자[], xFixed?: 정수[], x?: 정수[][], y: 정수[][], z: 정수[][] }
 */
export const REPLAY_FORMAT = 'carrot-hmi.replay.v1';

/** 도로 모양의 정밀도: 1 m = 100 */
const SCALE = 100;

export const GEOMETRY_KEYS = ['path', 'laneLines', 'roadEdges'];

const allSame = (values) => values.every((value) => value === values[0]);

function packAxis(lines, axis) {
  const last = [];
  return lines.map((line) => line.map((point, k) => {
    const value = Math.round(point[axis] * SCALE);
    const delta = value - (last[k] ?? 0);
    last[k] = value;
    return delta;
  }));
}

function packLine(lines) {
  const counts = lines.map((line) => line.length);
  const packed = { count: allSame(counts) ? counts[0] : counts };
  const xRows = lines.map((line) => line.map((point) => Math.round(point[0] * SCALE)));
  if (allSame(xRows.map(String))) packed.xFixed = xRows[0];
  else packed.x = packAxis(lines, 0);
  packed.y = packAxis(lines, 1);
  packed.z = packAxis(lines, 2);
  return packed;
}

function unpackLine(packed, frameCount) {
  const lastX = [];
  const lastY = [];
  const lastZ = [];
  const lines = new Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    const count = Array.isArray(packed.count) ? packed.count[i] : packed.count;
    const line = new Array(count);
    for (let k = 0; k < count; k++) {
      const x = packed.xFixed ? packed.xFixed[k] : (lastX[k] = (lastX[k] ?? 0) + packed.x[i][k]);
      const y = (lastY[k] = (lastY[k] ?? 0) + packed.y[i][k]);
      const z = (lastZ[k] = (lastZ[k] ?? 0) + packed.z[i][k]);
      line[k] = [x / SCALE, y / SCALE, z / SCALE];
    }
    lines[i] = line;
  }
  return lines;
}

const withoutGeometry = (frame) => Object.fromEntries(
  Object.entries(frame).filter(([key]) => !GEOMETRY_KEYS.includes(key)),
);

/** 정규화한 프레임 목록 → 파일 내용 */
export function packReplay({ fps, duration, vehicle, params, frames }) {
  const plain = frames.map(withoutGeometry);
  const changes = [];
  for (let i = 1; i < plain.length; i++) {
    const before = plain[i - 1];
    changes.push(Object.fromEntries(
      Object.entries(plain[i]).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key])),
    ));
  }
  return {
    format: REPLAY_FORMAT,
    fps,
    duration,
    vehicle,
    params,
    first: plain[0],
    changes,
    geometry: {
      path: packLine(frames.map((frame) => frame.path)),
      laneLines: [0, 1, 2, 3].map((k) => packLine(frames.map((frame) => frame.laneLines[k]))),
      roadEdges: [0, 1].map((k) => packLine(frames.map((frame) => frame.roadEdges[k]))),
    },
  };
}

/** 파일 내용 → 온전한 프레임 목록. 바뀌지 않은 값은 앞 프레임과 같은 객체를 나눠 쓰므로 고치지 않는다. */
export function unpackReplay(file) {
  if (file.format !== REPLAY_FORMAT) throw new Error(`알 수 없는 주행 기록 형식: ${file.format}`);
  const frameCount = file.changes.length + 1;
  const path = unpackLine(file.geometry.path, frameCount);
  const laneLines = file.geometry.laneLines.map((line) => unpackLine(line, frameCount));
  const roadEdges = file.geometry.roadEdges.map((line) => unpackLine(line, frameCount));

  const frames = new Array(frameCount);
  let values = file.first;
  for (let i = 0; i < frameCount; i++) {
    if (i > 0) values = { ...values, ...file.changes[i - 1] };
    frames[i] = {
      ...values,
      path: path[i],
      laneLines: laneLines.map((line) => line[i]),
      roadEdges: roadEdges.map((line) => line[i]),
    };
  }
  return { fps: file.fps, duration: file.duration, vehicle: file.vehicle, params: file.params, frames };
}
