import { mixColor } from '../core/color.js';
import { formatDistance } from '../core/format.js';
import { drawThinned } from '../core/layer.js';
import { holdValue, phase, presence, settled } from '../core/motion.js';
import { clamp, mix, num } from '../core/number.js';
import { hysteresis } from '../core/state.js';
import { drawNumber, measureNumber, measureText, weight } from '../core/text.js';
import { layoutLaneDock } from '../layout/lane-dock.js';
import { drawCarFrame } from './car-frame.js';
import { leadBox } from './lead-geometry.js';

export const leadBoxMeta = {
  id: 'lead-box', name: '앞차 박스', group: 'road', devices: ['c3', 'c4'], tokens: ['lead-box'],
  summary: '앞차를 네 변으로 감싸고 거리를 0.1 m 까지 적습니다. 테두리 색은 무엇으로 잡은 차인지, 숫자 색과 테두리 굵기는 얼마나 위험한지 알립니다.',
};

const ABOVE_MODE = 76; // 주행 방식 글자의 기준선에서 숫자의 기준선까지

/** 단계. 가깝거나 부딪힐 때까지 남은 시간이 짧으면 위험 */
export function leadLevel(ui, lead, t) {
  const distance = num(lead.dRel);
  const closing = lead.vRel != null ? +lead.vRel : lead.vLead != null ? +lead.vLead - ui.frame.vEgoMps : 0;
  const time = closing < -0.3 ? distance / Math.max(0.3, -closing) : Infinity;
  if (distance < t.dangerDistance || time < t.dangerTime) return 'danger';
  if (distance < t.cautionDistance || time < t.cautionTime) return 'caution';
  return 'normal';
}

/** 무엇으로 잡은 앞차인지: 카메라만 · 차에 달린 레이더(SCC) · 레이더 트랙 */
function leadSource(lead) {
  const id = num(lead.radarTrackId, 0);
  return !lead.radar || id < 0 ? 'vision' : id < 1 ? 'scc' : 'track';
}

/** 테두리 아래쪽과 위쪽의 색. 잠깐 바뀐 것은 무시하고, 바뀔 때는 서서히 섞는다 */
function sourceColors(ui, lead, t) {
  const colors = { vision: [t.vision, t.visionTop], scc: [t.scc, t.sccTop], track: [t.track, t.trackTop] };
  const { from, value, k } = settled(ui, 'leadSource', leadSource(lead), () => t.sourceAfter / 1000, t.sourceBlend / 1000);
  return colors[value].map((color, i) => mixColor(colors[from][i], color, k));
}

/** 숨쉬는 것은 둘레의 빛뿐이다. 선과 숫자는 그대로라 깜박여 보이지 않는다. 위험하면 켜진 채로 있다 */
function halo(ui, danger, t) {
  const breath = danger ? 1 : 0.5 - 0.5 * Math.cos(((ui.time * 1000) / t.glowPeriod) * 2 * Math.PI);
  return { width: t.stroke + 1, line: mix(t.glowLineMin, t.glowLineMax, breath), glow: mix(t.glowAlphaMin, t.glowAlphaMax, breath), blur: mix(t.glowBlurMin, t.glowBlurMax, breath) };
}

/** 박스가 화면 아래로 내려온 정도. 켜질 때와 꺼질 때의 높이가 달라 오가지 않는다 */
const lowered = (ui, key, y, on, off) => phase(ui, key, hysteresis(ui.memory, `${key}On`, y > on, y <= off)).k;

/** 숫자를 아래 변 안(0)에 둘지 아래(1)로 내릴지. 둘 중 하나로 정하고 짧게 옮긴다 */
function digitDrop(ui, spare, t) {
  const { memory, time } = ui;
  const m = memory.leadDrop;
  const fresh = !m || Math.abs(time - m.time) > 0.35;
  const goal = fresh || spare < t.dropOut || spare > t.dropIn + 32 ? (spare < (fresh ? t.dropIn : t.dropOut) ? 1 : 0) : m.goal;
  const from = fresh ? goal : m.value;
  const dt = fresh ? 0 : time - m.time;
  const value = clamp(from + clamp(goal - from, -dt * 4, Math.max(0, dt) * 4), 0, 1);
  memory.leadDrop = { time, goal, value };
  return value;
}

/** C4: 숫자는 왼쪽 속도 묶음과 오른쪽 회전 안내 사이에 둔다 */
function compactDigitX(ui, scene, box, digitY, width, size) {
  const { ctx, frame } = ui;
  const { compact, view } = scene;
  const x = Math.max(box.x, compact.all + width / 2);
  if (digitY <= 184) return Math.min(x, view.w);
  const turn = frame.tbt?.xDistToTurn > 0 ? 24 + measureText(ctx, formatDistance(frame.tbt.xDistToTurn), ui.tokens('turn-guide').distanceSize, weight.value) : 12;
  return Math.min(x, view.w - turn - width / 2);
}

const overlaps = (ui, box, areas) => {
  const m = ui.ctx.getTransform();
  const [x0, x1] = [(box.x - box.half) * m.a + m.e - 12, (box.x + box.half) * m.a + m.e + 12];
  const [y0, y1] = [box.top * m.d + m.f - 12, box.y * m.d + m.f + 12];
  return areas.some((a) => x0 < a.x + a.w && x1 > a.x && y0 < a.y + a.h && y1 > a.y);
};

export function drawLeadBox(ui, scene) {
  const { ctx, frame, big } = ui;
  const t = ui.tokens('lead-box');
  const lead = frame.leadOne;
  const present = lead && lead.status !== false;
  const lock = phase(ui, 'lead', present && num(lead.dRel) > t.minDistance);
  if (!present) { delete ui.memory.leadSmooth; return; }
  if (!(num(lead.dRel, null) > t.minDistance)) return;
  const box = leadBox(ui, scene, t);
  if (!box) return;

  const level = leadLevel(ui, lead, t);
  const [color, light] = sourceColors(ui, lead, t);
  const ink = level === 'danger' ? mixColor(t.danger, t.text, 0.25) : level === 'caution' ? t.caution : t.text;
  const text = `${holdValue(ui, 'leadMeters', num(lead.dRel), t.digitInterval / 1000, t.digitJump).toFixed(1)}m`;
  const size = big ? Math.round(clamp(box.half * t.digitScale, t.digitMin, t.digitMax)) : t.digitMax;
  const width = measureNumber(ctx, text, size, weight.value);
  const drop = big ? digitDrop(ui, box.half - (width + t.digitGap) / 2, t) : 0;
  // 바로 앞에 서면 아래 변이 화면 아래 글자와 겹친다. 그때는 숫자를 박스 안으로 올리고 변 가운데를 비운다
  const inside = big ? lowered(ui, 'leadInside', box.y, t.digitInsideAt, t.digitInsideOut) : 0;
  const open = big ? lowered(ui, 'leadOpen', box.y, t.openAt, t.openOut) : 0;
  // 차로 안내가 나오면 주행 방식 글자가 올라온다. 숫자는 늘 그 위에 둔다
  const lowest = big ? layoutLaneDock(ui).labelY - scene.view.y - ABOVE_MODE : Infinity;
  const y = big ? Math.min(mix(box.y + size * (0.36 + 0.78 * drop), Math.min(box.y - t.digitInsideRise, t.digitInsideMax), inside), lowest) : box.y + t.digitDrop;
  const x = big ? box.x : compactDigitX(ui, scene, box, y, width, size);
  Object.assign(scene.lead, { drawn: true, x, y: box.y, top: box.top, half: box.half, size, textBottom: y });

  if (!scene.yielding) {
    const grip = lock.p !== null && lock.on ? Math.pow(1 - clamp(lock.p * 2, 0, 1), 3) * t.grip : 0; // 처음 잡을 때 바깥에서 한 번 조인다
    const danger = level === 'danger';
    const areas = scene.areas.length && overlaps(ui, box, scene.areas) ? scene.areas : [];
    drawThinned(ui, areas, ui.tokens('road-layer').lead, [], () => {
      ui.ctx.save();
      ui.ctx.globalAlpha *= presence({ on: true, k: lock.k });
      drawCarFrame(ui, { ...box, half: box.half + grip, top: Math.max(box.top - grip, big ? t.minTop : 14) }, {
        t, color, light, middle: 0.45, halo: halo(ui, danger, t), stroke: danger ? t.strokeDanger : t.stroke, radius: t.radius, minHeight: t.minBoxHeight,
        // 앞차로 눈이 가게 안쪽만 살짝 누른다. 테두리에 가까울수록 조금 더 진하다
        inside: [[0, t.inner, t.innerBottom], [0.35, t.inner, t.innerMid], [0.65, t.inner, t.innerMid], [1, t.inner, t.innerTop]],
        shadow: { alpha: t.shadowAlpha, blur: t.shadowBlur, y: t.shadowY },
        ...(big ? { slot: (width + t.digitGap) * (1 - clamp((drop - 0.6) / 0.4, 0, 1)) * (1 - inside) + t.openWidth * open } : { bar: danger ? t.barDanger : t.bar }),
      });
      ui.ctx.restore();
    });
  }
  scene.taken.push({ x: x - width / 2 - 10, y: y - size * 0.85, w: width + 20, h: size * 1.1 });
  if (!scene.yielding) drawNumber(ui, text, x, y, { size, weight: weight.value, color: ink, align: 'center' });
}
