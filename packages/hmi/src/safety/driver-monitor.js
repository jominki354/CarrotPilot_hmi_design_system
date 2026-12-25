import { alpha } from '../core/color.js';
import { num } from '../core/number.js';
import { drawBadge, drawText, outlineWidth } from '../core/text.js';
import { layoutSpeedBlock } from '../layout/speed-block.js';
import { monitorState } from '../layout/monitor-word.js';
import { closedEye, figurePen, wheelShape } from './figures.js';

export const driverMonitorMeta = {
  id: 'driver-monitor', name: 'DM', group: 'safety', devices: ['c3', 'c4'], tokens: ['driver-monitor'],
  summary: '운전자를 살피는 눈. 찾는 중·정상·핸들 잡기·경고가 색뿐 아니라 모양과 글자로도 다릅니다. 살피지 않을 때는 같은 자리에 어둡게 남습니다.',
};

const FULL = Math.PI * 2;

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
    const pen = figurePen(ctx, grow, grow ? under : null);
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
    const state = monitorState(ui.frame);
    if (state) drawEye(ui, state, ui.screen.contentWidth - t.insetX, t.y, t.radius, t);
    return;
  }
  const { monitor } = layoutSpeedBlock(ui);
  if (!monitor) return;
  const color = drawEye(ui, monitor.state, monitor.x, monitor.y, monitor.r, t);
  // 옆의 기어·주행모드와 같은 줄에 선다
  const x = monitor.x + monitor.r + t.wordGap;
  if (monitor.state === 'warning') drawBadge(ui, monitor.word, x, monitor.baseline, { size: t.wordSize });
  else drawText(ui, monitor.word, x, monitor.baseline, { size: t.wordSize, color: monitor.state === 'wheel' ? color : monitor.state === 'idle' ? t.off : t.word });
}
