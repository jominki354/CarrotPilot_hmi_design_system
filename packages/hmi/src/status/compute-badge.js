import { fadeIn } from '../core/motion.js';
import { drawBadge, drawText, fitLines, measureText, outlineColor, outlineWidth, weight } from '../core/text.js';
import { fillCircle } from '../core/shape.js';
import { layoutCarrotCorner } from '../layout/carrot-corner.js';
import { layoutCompactTop } from '../layout/compact-top.js';
import { layoutNoticeCards } from '../layout/notice-cards.js';
import { computeState } from '../layout/compute-state.js';

export const computeBadgeMeta = {
  id: 'compute-badge', name: 'eGPU·Jetson', group: 'status', devices: ['c3', 'c4'], tokens: ['compute-badge'],
  summary: '외부 연산 장치의 상태. 색을 못 봐도 알 수 있게 점의 모양도 함께 달라집니다.',
};

/** 채운 점 = 일하는 중·오류, 덜 닫힌 고리 = 준비 중, 고리 = 준비됨·할 일 남음 */
function drawDot(ui, badge, x, y, r) {
  const { ctx } = ui;
  fillCircle(ctx, x, y, r + outlineWidth(ui, r * 3), outlineColor(ui));
  if (badge.state === 'active' || badge.state === 'error') {
    fillCircle(ctx, x, y, r, badge.color);
    return;
  }
  const width = r * 0.5;
  const loading = badge.state === 'loading';
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(x, y, r - width / 2, loading ? -Math.PI / 2 : 0, loading ? Math.PI : Math.PI * 2);
  ctx.strokeStyle = badge.color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

/** C3: 당근 바로 아래. 짧으면 당근 가운데에 맞추고 길면 오른쪽 끝에서 왼쪽으로 늘어난다 */
function drawWide(ui, source, t) {
  const { ctx, screen } = ui;
  const badge = computeState(ui, source);
  const right = screen.width - screen.padX;
  const busy = layoutNoticeCards(ui).smallHalf;
  const room = busy ? Math.min(t.maxWidth, right - (screen.width / 2 + busy + 40)) : t.maxWidth; // 알림 카드가 먼저다
  const lead = t.dot * 2 + t.dotGap;
  const lines = busy ? [badge.label] : fitLines(ctx, badge.label, room - lead, t.size, t.size).lines;
  const width = Math.max(...lines.map((line) => measureText(ctx, line, t.size, weight.text)));
  if (width + lead > room) return;
  const x = Math.min(layoutCarrotCorner(ui).x + (width + lead) / 2, right);
  const draw = badge.state === 'error' ? drawBadge : drawText;
  lines.forEach((line, i) => draw(ui, line, x, t.y + i * t.lineHeight, { size: t.size, color: badge.color, align: 'right' }));
  drawDot(ui, badge, x - measureText(ctx, lines[0], t.size, weight.text) - t.dotGap - t.dot, t.y - t.size * 0.36, t.dot);
}

function drawCompact(ui, t) {
  const { badge } = layoutCompactTop(ui);
  if (!badge) return;
  const draw = badge.state === 'error' ? drawBadge : drawText;
  badge.lines.forEach((line, i) => draw(ui, line, badge.x + t.textX, t.y + i * t.lineHeight, { size: t.size, color: badge.color, maxWidth: badge.width }));
  drawDot(ui, badge, badge.x + t.dotX, t.dotY, t.dot);
}

export function drawComputeBadge(ui) {
  const t = ui.tokens('compute-badge');
  if (ui.big) fadeIn(ui, 'computeBadge', ui.frame.egpu || null, (source) => drawWide(ui, source, t));
  else drawCompact(ui, t);
}
