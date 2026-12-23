import { alpha } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { change } from '../core/motion.js';
import { isDriving } from '../core/state.js';
import { drawText, weight } from '../core/text.js';
import { layoutLaneDock } from '../layout/lane-dock.js';

export const laneModeMeta = {
  id: 'lane-mode', name: 'lanemode·laneless', group: 'guide', devices: ['c3'], tokens: ['lane-mode'],
  summary: '차선을 보고 달리는지, 길 전체를 보고 달리는지. 차로 안내 바로 위에 늘 있습니다.',
};

export function drawLaneMode(ui) {
  const { ctx, frame } = ui;
  const t = ui.tokens('lane-mode');
  const x = ui.screen.width / 2;
  const { labelY } = layoutLaneDock(ui);
  const fresh = change(ui, 'laneMode', !!frame.activeLaneLine);
  if (fresh > 0) drawGlow(ctx, x, labelY - 20, t.glowX, t.glowY, t.on, t.glowAlpha * fresh);
  drawText(ui, frame.activeLaneLine ? 'lanemode' : 'laneless', x, labelY, {
    size: t.size, weight: weight.value, color: isDriving(frame) ? t.on : alpha(t.off, t.offAlpha), align: 'center',
  });
}
