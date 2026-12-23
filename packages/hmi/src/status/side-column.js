import { alpha, mixColor } from '../core/color.js';
import { clamp, num } from '../core/number.js';
import { fillCircle, linearFade } from '../core/shape.js';
import { cruiseState } from '../core/state.js';
import { vehicleRows } from './vehicle-rows.js';

export const sideColumnMeta = {
  id: 'side-column', name: 'C4 오른쪽 열', group: 'status', devices: ['c4'], tokens: ['side-column'],
  summary: '신호등과 신뢰도 공, 차량 값. 레거시 화면을 그대로 옮겼고 색과 자리를 바꾸지 않습니다.',
};

const PAUSED = 3;
const GREEN_SHOWN = 2; // 초
const LIGHT_FOLLOW = 1 / 61;
const BALL_FOLLOW = 1 / 11;

/** 원본은 핸들만 잡은 것을 개입으로 보지 않는다 */
const sideState = (frame) => (frame.started ? cruiseState(frame) : 'off');

/** 신뢰도: 곧 해제되거나 운전자가 개입할 가능성이 낮을수록 1 에 가깝다 */
function confidence(frame) {
  if (sideState(frame) === 'off') return -0.5;
  const p = frame.disengageProbs;
  return (1 - num(p?.brake, 1)) * (1 - num(p?.steerOverride, 1));
}

/** 20 Hz 로 따라가던 원본의 움직임을 시간으로 옮겼다. 건너뛰면 멈춘 상태로 바로 간다 */
function followSide(ui) {
  const { frame, memory, time } = ui;
  const m = memory.side;
  const steps = m ? Math.round((time - m.time) * 20) : -1;
  if (m && steps === 0) return m;
  const fresh = !m || steps < 0 || steps > 12;
  const next = fresh ? { light: 0, alpha: 0, ball: null, greenAt: null } : { ...m };
  next.time = time;
  let shown = false;
  if (frame.signalDetectionPaused) {
    next.light = PAUSED;
    next.alpha = 1;
  } else {
    if (next.light === PAUSED) next.alpha = 0;
    const signal = Math.round(num(frame.longTrafficState));
    if (signal === 2 && next.light !== 2) next.greenAt = fresh ? -Infinity : time; // 처음부터 초록이면 이미 지나간 신호로 본다
    next.light = signal === 1 || signal === 2 ? signal : 0;
    shown = signal === 1 || (signal === 2 && time - next.greenAt <= GREEN_SHOWN);
    const goal = shown ? 1 : 0;
    next.alpha = fresh ? goal : goal + (next.alpha - goal) * Math.pow(1 - LIGHT_FOLLOW, steps);
  }
  if (next.ball === null) next.ball = confidence(frame);
  else if (next.alpha <= 0.05 && !frame.signalAssist) next.ball = confidence(frame) + (next.ball - confidence(frame)) * Math.pow(1 - BALL_FOLLOW, steps);
  memory.side = next;
  return next;
}

function drawBall(ctx, x, y, r, top, bottom, strength = 1) {
  fillCircle(ctx, x, y, r, linearFade(ctx, 0, y - r, 0, y + r, [[0, alpha(top, strength)], [1, alpha(bottom, strength)]]));
}

function ring(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawLight(ui, side, t) {
  const { ctx, frame: { signalAssist: assist } } = ui;
  const { centerX: x, radius: r } = t;
  const y = r;
  if (side.light === PAUSED) {
    fillCircle(ctx, x, y, r, t.pausedFill);
    ring(ctx, x, y, r, t.pausedRing);
    ctx.fillStyle = t.pausedBar;
    for (const s of [-1, 1]) ctx.fillRect(x + s * r * 0.27 - r * 0.09, y - r * 0.45, r * 0.18, r * 0.9);
    return;
  }
  const red = side.light === 1;
  drawBall(ctx, x, y, r, red ? t.redTop : t.greenTop, red ? t.redBottom : t.greenBottom, clamp(side.alpha, 0, 1));
  if (!assist || !(assist.color || assist.action || assist.stale)) return;
  const palette = [t.ringNone, t.ringRed, t.ringGreen, t.ringAmber];
  const color = palette[clamp(Math.round(num(assist.color)), 0, 3)];
  for (const inset of [3, 2, 1]) ring(ctx, x, y, r - inset, assist.stale ? mixColor(t.background, color, 0.55) : color);
  const action = clamp(Math.round(num(assist.action)), 0, 3);
  if (!action) return;
  fillCircle(ctx, x, y, r * 0.32, t.dotUnder);
  fillCircle(ctx, x, y, r * 0.23, [null, t.ringRed, t.ringAmber, t.ringGreen][action]);
}

function drawConfidence(ui, ball, t) {
  const { ctx, frame, screen } = ui;
  const state = sideState(frame);
  const level = ball > t.highAt ? 'high' : ball > t.midAt ? 'mid' : 'low';
  const tone = state === 'override' ? 'override' : state === 'engaged' ? level : 'off';
  drawBall(ctx, t.centerX, t.radius + (1 - ball) * (screen.height - t.radius * 2), t.radius, t[`${tone}Top`], t[`${tone}Bottom`]);
}

/** 카메라 네 모서리를 둥글게 깎는다 */
function drawCorners(ui, t) {
  const { ctx, screen: { contentWidth: w, height: h } } = ui;
  const r = t.corner;
  ctx.fillStyle = t.background;
  for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r, 0);
    ctx.arc(r, r, r, -Math.PI / 2, Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawSideColumn(ui) {
  const { ctx, frame, screen } = ui;
  const t = ui.tokens('side-column');
  ctx.fillStyle = t.background;
  ctx.fillRect(screen.contentWidth, 0, screen.railWidth, screen.height);
  drawCorners(ui, t);
  vehicleRows(ui, t);
  const side = followSide(ui);
  const assisting = !!(frame.signalAssist && (frame.signalAssist.color || frame.signalAssist.action || frame.signalAssist.stale));
  if (side.alpha > 0.01 || assisting) drawLight(ui, side, t);
  if (side.alpha <= 0.05 && !assisting) drawConfidence(ui, side.ball, t);
}
