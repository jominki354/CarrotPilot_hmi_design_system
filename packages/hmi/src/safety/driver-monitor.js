import { alpha } from '../core/color.js';
import { num } from '../core/number.js';
import { drawText, outlineWidth } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';
import { monitorState } from '../layout/monitor-word.js';

export const driverMonitorMeta = {
  id: 'driver-monitor', name: 'DM', group: 'safety', devices: ['c3', 'c4'], tokens: ['driver-monitor'],
  summary: '운전자를 살피는 눈. 찾는 중·정상·핸들 잡기·경고가 색뿐 아니라 모양과 글자로도 다릅니다. 살피지 않을 때는 같은 자리에 어둡게 남습니다.',
};

const FULL = Math.PI * 2;

/** 핸들을 잡으라는 그림: 핸들과 양쪽 손 */
function wheelShape(pen, ctx, r, color, hands) {
  pen.line(color, r * 0.22, () => ctx.arc(0, 0, r * 0.7, 0, FULL));
  pen.line(color, r * 0.18, () => { ctx.moveTo(-r * 0.66, r * 0.02); ctx.lineTo(r * 0.66, r * 0.02); ctx.moveTo(0, 0); ctx.lineTo(0, r * 0.66); });
  pen.fill(color, () => ctx.arc(0, r * 0.02, r * 0.22, 0, FULL));
  for (const side of [Math.PI, 0]) pen.line(hands, r * 0.36, () => ctx.arc(0, 0, r * 0.72, side - 0.3, side + 0.3));
}

/** 감긴 눈: 눈꺼풀과 속눈썹 세 가닥 */
function closedEye(pen, ctx, r, color) {
  pen.line(color, r * 0.2, () => { ctx.moveTo(-r * 0.9, -r * 0.12); ctx.quadraticCurveTo(0, r * 0.66, r * 0.9, -r * 0.12); });
  for (const [x, y, dx, dy] of [[-0.58, 0.22, -0.2, 0.3], [0, 0.32, 0, 0.36], [0.58, 0.22, 0.2, 0.3]]) {
    pen.line(color, r * 0.17, () => { ctx.moveTo(r * x, r * y); ctx.lineTo(r * (x + dx), r * (y + dy)); });
  }
}

/** 뜬 눈. 얼굴을 찾는 동안만 눈동자가 좌우를 훑는다 */
function openEye(pen, ctx, r, color, pupil, sweep) {
  const x = sweep * r * 0.3;
  pen.fill(color, () => { ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r * 1.16, r, 0); ctx.quadraticCurveTo(0, r * 1.16, -r, 0); ctx.closePath(); });
  pen.fill(pupil, () => ctx.arc(x, 0, r * 0.4, 0, FULL));
  pen.fill(color, () => ctx.arc(x + r * 0.13, -r * 0.13, r * 0.12, 0, FULL));
}

function drawEye(ui, state, x, y, r, t) {
  const { ctx } = ui;
  const calm = ui.ink(t.color);
  const color = state === 'warning' ? t.danger : state === 'wheel' ? t.caution : state === 'idle' ? ui.ink(t.off) : calm;
  const sweep = state === 'tracking' || state === 'idle' ? 0 : Math.sin(num(ui.frame.t) * 1.6);
  const edge = outlineWidth(ui, r * 1.1);
  const under = alpha(t.under, t.underAlpha);
  // 같은 그림을 두 번: 먼저 굵고 어둡게 깔아 외곽선을 만들고 그 위에 색을 올린다
  for (const grow of [edge, 0]) {
    const pen = {
      line(ink, width, trace) { ctx.strokeStyle = grow ? under : ink; ctx.lineWidth = width + grow * 2; ctx.beginPath(); trace(); ctx.stroke(); },
      fill(ink, trace) {
        ctx.fillStyle = grow ? under : ink;
        ctx.beginPath();
        trace();
        ctx.fill();
        if (grow) { ctx.strokeStyle = under; ctx.lineWidth = grow * 2; ctx.stroke(); }
      },
    };
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (state === 'wheel') wheelShape(pen, ctx, r, color, calm);
    else if (state === 'warning') closedEye(pen, ctx, r, color);
    else openEye(pen, ctx, r, color, t.pupil, sweep);
    ctx.restore();
  }
  return color;
}

export function drawDriverMonitor(ui) {
  const t = ui.tokens('driver-monitor');
  if (!ui.big) {
    const state = ui.frame.alert ? null : monitorState(ui.frame);
    if (state) drawEye(ui, state, ui.screen.contentWidth - t.insetX, t.y, t.radius, t);
    return;
  }
  const { monitor } = layoutSpeedBlock(ui);
  if (!monitor) return;
  const color = drawEye(ui, monitor.state, monitor.x, monitor.y, monitor.r, t);
  const alarmed = monitor.state === 'warning' || monitor.state === 'wheel';
  drawText(ui, monitor.word, monitor.x + monitor.r + t.wordGap, monitor.y + t.wordSize * 0.364, { size: t.wordSize, color: alarmed ? color : monitor.state === 'idle' ? t.off : t.word });
}
