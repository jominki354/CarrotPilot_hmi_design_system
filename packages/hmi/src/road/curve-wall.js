import { alpha, mixColor } from '../core/color.js';
import { clamp, mix, num } from '../core/number.js';
import { HALF, at, smooth } from '../core/road-paint.js';
import { fillPolygon, linearFade } from '../core/shape.js';
import { pathSurface } from './path-surface.js';

export const curveWallMeta = {
  id: 'curve-wall', name: '커브 벽', group: 'road', devices: ['c3', 'c4'], tokens: ['curve-wall'],
  summary: '몸이 쏠릴 커브 바깥에 붉은 벽이 서고 꺾는 쪽 화살이 지나갑니다. 많이 쏠릴수록 높고 진합니다.',
};

const START = 4.4; // m
const REACH = 74;
// 벽 높이에 대한 화살의 아래와 위, 화살 길이 m
const ARROW = { low: 0.18 / 1.15, high: 1 / 1.15, long: 1.5 };

const OWN_CHANGE = 0.7; // 차선을 옮기며 스스로 만드는 쏠림 m/s². 그만큼은 커브로 보지 않는다

const whole = (points) => points.every(Boolean);

/** 앞으로 x 미터에서의 쏠림. 칸 사이를 이어 읽어야 달리는 동안 벽 높이가 떨리지 않는다 */
function readLateral({ travelled, lateral }) {
  const offset = travelled - Math.floor(travelled);
  return (x) => {
    const d = clamp(x + offset, 0, lateral.length - 1.01);
    const i = Math.floor(d);
    return mix(lateral[i], lateral[i + 1], d - i);
  };
}

/** 커브 바깥에 빛 벽이 서고, 벽에 꺾는 쪽 화살이 줄지어 있다 */
export function drawCurveWall(ui, scene) {
  const { ctx, frame } = ui;
  const { curve } = frame;
  const surface = pathSurface(ui, scene);
  if (!surface || !(curve?.lateral?.length > 1)) return;
  const t = ui.tokens('curve-wall');
  const end = Math.min(surface.maxDistance, REACH);
  // 좁게 도는 것은 교차로 회전이다. 운전자가 이미 아는 일이라 띄우지 않는다
  const bend = Math.max(0, ...curve.lateral.slice(5, 40).map(Math.abs)) / Math.max(num(frame.vEgoMps), 3) ** 2;
  const open = 1 - smooth((bend - t.sharpest) / t.sharpestOver);
  if (open < 0.03) return;
  const read = readLateral(curve);
  const from = t.from + OWN_CHANGE * scene.leaving;
  const power = (x, sign) => smooth((sign * read(x) - from) / t.over) * open;
  const deep = mixColor(t.floor, t.color, t.floorMix);
  // 벽 높이는 끝까지 같고, 내 차 쪽과 먼 쪽 끝에서 진하기만 서서히 빠진다
  const tip = (x) => smooth((end - x) / Math.min(18, end * 0.4));
  const fade = (x) => smooth((x - START) / 4.2) * tip(x);
  const cuts = [];
  for (let x = START; x < end - 0.05; x += x < 9 ? 0.15 : x < 15 ? 0.5 : x < 30 ? 1 : 2) cuts.push(x);
  // 조각이 만나는 세로 변을 화소에 딱 맞춘다. 어긋나면 겹친 자리가 세로줄로 보인다. 기기는 이어진 띠 하나로 그린다
  const m = ctx.getTransform();
  const snap = (p) => p && { x: (Math.round(p.x * m.a + m.e) - m.e) / m.a, y: p.y };

  for (const sign of [1, -1]) {
    const y = -sign * HALF; // 오른쪽 커브면 몸은 왼쪽으로 쏠린다. 벽은 길 바깥 선 바로 위에 선다
    const tall = (x) => t.height * power(x, sign);
    // 먼 쪽부터. 조각 자리는 내 차 기준으로 고정한다. 도로에 붙이면 조각 경계가 빠르게 지나가 번쩍인다
    for (let i = cuts.length - 1; i >= 0; i--) {
      const x = cuts[i];
      const to = cuts[i + 1] ?? end;
      const far = Math.min(to, end) + 0.004;
      const middle = (x + far) / 2;
      const k = power(middle, sign);
      if (k < 0.04) continue;
      const floor = [at(ui, scene, x, -HALF), at(ui, scene, far, -HALF), at(ui, scene, far, HALF), at(ui, scene, x, HALF)];
      if (whole(floor)) fillPolygon(ctx, floor, alpha(deep, t.floorAlpha * k * tip(middle)));
      const [a, b] = [snap(at(ui, scene, x, y)), snap(at(ui, scene, to, y))];
      const [c, d] = [at(ui, scene, to, y, tall(to)), at(ui, scene, x, y, tall(x))];
      if (!whole([a, b, c, d])) continue;
      c.x = b.x; // 벽은 화면에서 곧게 선다
      d.x = a.x;
      const seen = k * fade(middle);
      fillPolygon(ctx, [a, b, c, d], linearFade(ctx, a.x, a.y, d.x, d.y, [[0, alpha(t.color, t.lowAlpha * seen)], [1, alpha(t.color, t.topAlpha * seen)]]));
    }
    // 표지판처럼 벽에 붙은 화살. 도로에 붙어 있어 달리면 지나간다
    const first = Math.ceil((curve.travelled + 6) / t.arrowStep) * t.arrowStep - curve.travelled;
    for (let x = first; x < end - 2; x += t.arrowStep) {
      const k = power(x, sign);
      if (k < 0.2) continue;
      const { low, high, long } = ARROW;
      const show = smooth((k - 0.2) / 0.25) * smooth((x - 9) / 4) * tip(x + 1); // 바로 앞에서는 화살이 크게 일그러져 보이므로 먼저 사라진다
      // 벽은 앞뒤로 놓여 있어, 앞쪽을 가리키면 화면에서는 꺾는 쪽을 가리킨다
      const shape = [[0, low], [1, (low + high) / 2], [0, high], [0.75, high], [1.75, (low + high) / 2], [0.75, low]]
        .map(([ahead, h]) => at(ui, scene, x + ahead * long, y, h * tall(x + long)));
      if (whole(shape)) fillPolygon(ctx, shape, alpha(t.arrow, t.arrowAlpha * k * show));
    }
  }
}
