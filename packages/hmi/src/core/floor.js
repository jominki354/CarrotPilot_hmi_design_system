/*
 * 갈 길을 차선이 놓인 바닥에 붙인다.
 * 갈 길의 높이는 '카메라가 지나갈 자리'라서 카메라 높이를 빼야 바닥이 되는데, 그 높이는 차와 거치 자리마다 다르고 언덕과
 * 요철에서도 차선 바닥과 어긋난다. 모델이 따로 본 차선의 높이를 쓰면 길과 차선이 늘 한 바닥에 놓인다.
 * 기기에서는 ingest 의 derive/steady/floor 가 같은 셈을 한다.
 */
import { between } from './geometry.js';
import { clamp, mix } from './number.js';

/** 화면이 갈 길 아래로 내려 그리는 양(m). path 토큰의 lift 와 같다 */
const CAMERA = 1.22;
const BESIDE = [0.5, 4]; // 차선 밖으로 이만큼(m) 벗어나면 차선의 높이를 덜 믿고, 더 벗어나면 믿지 않는다
const smooth = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };

/** 앞으로 x 에서 선의 [좌우, 높이]. x 는 커지는 순서로만 묻는다. 끝을 넘으면 마지막 값이다 */
function reader(line) {
  let i = 0;
  return (x) => {
    while (i < line.length - 2 && line[i + 1][0] < x) i++;
    const run = line[i + 1][0] - line[i][0];
    const u = run > 0 ? clamp((x - line[i][0]) / run, 0, 1) : 0;
    return run > 0 ? [between(line, i, u, 1), between(line, i, u, 2)] : [line[i][1], line[i][2]];
  };
}

/** 내 차로의 두 차선 사이를 이은 바닥에 놓인 길. 차선에서 멀어진 뒤로는 길의 제 기울기를 잇는다 */
export function onFloor(path, left, right) {
  if (!(path?.length > 1 && left?.length > 2 && right?.length > 2)) return path;
  const [readLeft, readRight] = [reader(left), reader(right)];
  let most = -Infinity;
  let drop = null;
  return path.map(([x, y, z]) => {
    most = Math.max(most, x); // 되돌아 굽은 길에서는 x 가 줄어든다
    const [[ly, lz], [ry, rz]] = [readLeft(most), readRight(most)];
    const width = ry - ly;
    const across = width > 1 ? clamp((y - ly) / width, 0, 1) : 0.5;
    const outside = Math.max(ly - y, y - ry, 0) + (most - x);
    const want = mix(lz, rz, across) - CAMERA - z;
    drop = drop === null ? want : mix(want, drop, smooth((outside - BESIDE[0]) / (BESIDE[1] - BESIDE[0])));
    return [x, y, z + drop];
  });
}
