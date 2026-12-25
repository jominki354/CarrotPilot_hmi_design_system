import { alpha } from '../core/color.js';
import { num } from '../core/number.js';
import { drawBadge, drawNumber, drawText, measureNumber, measureText, weight } from '../core/text.js';
import { layoutCarrotCorner } from '../layout/carrot-corner.js';
import { layoutCompactTop, showsDebugRow } from '../layout/compact-top.js';

export const deviceStatusMeta = {
  id: 'device-status', name: '기기 상태', group: 'status', devices: ['c3', 'c4'], tokens: ['device-status'],
  summary: 'SR·CPU·MEM·DISK·VOLT. 칸마다 가장 긴 값의 폭을 잡아 두어 값이 바뀌어도 밀리지 않습니다.',
};

const steerRatio = (frame) => (frame.borderInfo ? num(frame.borderInfo.steerRatio, null) : null);

/** 왼쪽부터 보이는 순서. widest 는 그 칸에 올 수 있는 가장 긴 값 */
function slots(frame, t) {
  const device = frame.device || {};
  const ratio = steerRatio(frame);
  return [
    ratio != null && { name: 'SR', value: ratio.toFixed(1), widest: '88.8' },
    device.cpuTempC != null && { name: 'CPU', value: `${Math.round(device.cpuTempC)}°`, widest: '88°', bad: device.cpuTempC > t.cpuLimit },
    device.memoryPct != null && { name: 'MEM', value: `${Math.round(device.memoryPct)}%`, widest: '88%', bad: device.memoryPct > t.memoryLimit },
    // 레거시와 같이 남은 공간이 아니라 쓴 공간의 비율이다
    device.freeSpacePct != null && { name: 'DISK', value: `${100 - Math.round(device.freeSpacePct)}%`, widest: '88%', bad: device.freeSpacePct < t.diskFree },
    device.voltage != null && { name: 'VOLT', value: `${Number(device.voltage).toFixed(1)}V`, widest: '88.8V', bad: device.voltage < t.voltageLimit },
  ].filter(Boolean);
}

function drawWide(ui, t) {
  const { ctx, frame } = ui;
  if (!frame.device || num(frame.showDeviceState, 1) <= 0) return;
  let x = layoutCarrotCorner(ui).leftEdge - t.carrotGap;
  for (const { name, value, widest, bad } of slots(frame, t).reverse()) {
    x -= measureNumber(ctx, widest, t.size, weight.text);
    if (bad) drawBadge(ui, value, x, t.y, { size: t.size });
    else drawNumber(ui, value, x, t.y, { size: t.size, color: t.value });
    drawText(ui, name, x - t.nameGap, t.y, { size: t.nameSize, weight: weight.label, color: bad ? t.value : alpha(t.name, t.nameAlpha), align: 'right' });
    x -= t.nameGap + measureText(ctx, name, t.nameSize, weight.label) + t.gap;
  }
}

function drawCompact(ui, t) {
  if (!showsDebugRow(ui)) return;
  const { frame } = ui;
  const { start } = layoutCompactTop(ui);
  const cpu = frame.device?.cpuTempC;
  const ratio = steerRatio(frame);
  const drawCpu = num(cpu) > t.cpuLimit ? drawBadge : drawText;
  const width = drawCpu(ui, `CPU ${cpu != null ? Math.round(cpu) : '--'}`, start, t.y, { size: t.size, color: t.value });
  drawText(ui, `SR ${ratio != null ? ratio.toFixed(1) : '--.-'}`, start + Math.max(width, t.minCpu) + t.gap, t.y, { size: t.size, color: t.value });
}

export function drawDeviceStatus(ui) {
  const t = ui.tokens('device-status');
  if (ui.big) drawWide(ui, t);
  else drawCompact(ui, t);
}
