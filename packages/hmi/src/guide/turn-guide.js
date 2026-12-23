import { formatDistance } from '../core/format.js';
import { phase, presence } from '../core/motion.js';
import { drawNumber, drawText, weight } from '../core/text.js';
import { layoutGuideBlock, guideStatus } from '../layout/guide-block.js';
import { drawTurnArrow } from './turn-arrow.js';

export const turnGuideMeta = {
  id: 'turn-guide', name: '회전 안내', group: 'guide', devices: ['c3', 'c4'], tokens: ['turn-guide'],
  summary: '다음 회전의 방향과 남은 거리, 길 이름, 도착까지 남은 시간·거리와 ATC 상태입니다.',
};

function drawCompact(ui, t) {
  const { frame } = ui;
  if (!(frame.tbt?.xDistToTurn > 0)) return;
  const right = ui.screen.contentWidth;
  drawTurnArrow(ui, frame.tbt.xTurnInfo, right - t.insetX, t.glyphY, t.glyph, guideStatus(ui).color, { size: t.arriveSize, width: t.insetX * 2 - 12 });
  drawText(ui, formatDistance(frame.tbt.xDistToTurn), right - t.textInset, t.distanceY, { size: t.distanceSize, weight: weight.value, color: t.color, align: 'right', maxWidth: t.maxWidth });
}

export function drawTurnGuide(ui) {
  const { ctx } = ui;
  const t = ui.tokens('turn-guide');
  if (!ui.big) { drawCompact(ui, t); return; }
  const shown = phase(ui, 'turnGuide', ui.frame.tbt);
  const { turn, baseY } = layoutGuideBlock(ui);
  if (!turn) return;
  ctx.save();
  ctx.globalAlpha *= presence(shown);
  const right = { align: 'right' };
  if (turn.distance) drawNumber(ui, turn.distance, turn.right, baseY - t.distanceLift, { size: t.distanceSize, weight: weight.value, color: t.color, ...right });
  if (turn.code) drawTurnArrow(ui, turn.code, turn.right - turn.distanceW - t.glyphGap / 2, baseY - t.glyphLift, t.glyph, turn.status.color, { size: t.arriveSize, width: t.glyphGap - 16 });
  if (turn.road) drawText(ui, turn.road, turn.right, baseY - t.roadLift, { size: t.roadSize, color: t.color, maxWidth: turn.maxWidth, ...right });
  if (turn.eta.text) {
    drawText(ui, turn.eta.text, turn.right, baseY - t.etaLift, { size: turn.eta.size, color: turn.status.color === t.caution ? t.caution : t.sub, maxWidth: turn.maxWidth, ...right });
  }
  ctx.restore();
}
