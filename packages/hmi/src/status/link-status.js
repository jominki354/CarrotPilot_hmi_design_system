import { drawGlow } from '../core/glow.js';
import { easeIn, phase } from '../core/motion.js';
import { num } from '../core/number.js';
import { drawText, measureText, weight } from '../core/text.js';
import { layoutCompactTop } from '../layout/compact-top.js';

export const linkStatusMeta = {
  id: 'link-status', name: 'GPS·NAVI·ROUTE·APN', group: 'status', devices: ['c3', 'c4'], tokens: ['link-status'],
  summary: 'GPS·NAVI·ROUTE·APN. 네 항목은 늘 같은 자리에 있고 켜진 것만 밝습니다. 꺼진 것은 어둡게 남습니다.',
};

/** forms = 그 칸에 올 수 있는 말. 가장 긴 말로 폭을 잡아 옆 글자가 움직이지 않는다 */
function items(frame) {
  const navi = String(frame.navi || '');
  const vehicle = /vnavi/i.test(navi) || !!frame.vehicleNaviAvailable;
  const external = !!navi && !/vnavi/i.test(navi);
  return [
    { text: 'GPS', on: !!frame.gpsHasFix },
    { text: vehicle && !external ? 'vNAVI' : 'NAVI', on: external || vehicle, forms: ['NAVI', 'vNAVI'] },
    { text: 'ROUTE', on: !!frame.routeActive },
    { text: frame.activeCarrot === 1 ? 'APM' : 'APN', on: frame.activeCarrot >= 1, forms: ['APN', 'APM'] },
  ];
}

function drawWide(ui, t) {
  const { ctx } = ui;
  const y = num(ui.frame.showDeviceState, 1) > 0 ? t.y : ui.tokens('device-status').y; // 기기 상태를 끄면 첫 줄로 올라온다
  const row = items(ui.frame).map((item) => ({ ...item, w: Math.max(...(item.forms || [item.text]).map((s) => measureText(ctx, s, t.size, weight.text))) }));
  let x = (ui.screen.width - row.reduce((sum, item) => sum + item.w, 0) - t.gap * (row.length - 1)) / 2;
  row.forEach((item, i) => {
    const center = x + item.w / 2;
    const state = phase(ui, `link:${i}`, item.on);
    const style = { size: t.size, align: 'center' };
    if (state.p !== null && state.on) drawGlow(ctx, center, y - 17, item.w * 0.75 + t.glowPad, t.glowY, t.on, t.glowAlpha * (1 - easeIn(state.p)));
    if (state.k < 0.99) drawText(ui, item.text, center, y, { ...style, color: t.off });
    if (state.k > 0.01) drawText(ui, item.text, center, y, { ...style, color: t.on, alpha: state.k });
    x += item.w + t.gap;
  });
}

export function drawLinkStatus(ui) {
  const t = ui.tokens('link-status');
  if (ui.big) { drawWide(ui, t); return; }
  const { line } = layoutCompactTop(ui);
  if (line) drawText(ui, line.text, line.x, t.y, { size: t.size, color: t.on, maxWidth: line.maxWidth });
}
