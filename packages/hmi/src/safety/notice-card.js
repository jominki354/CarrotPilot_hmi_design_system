/* 알림 카드 한 장. 신호등과 같은 판에 그림과 글자를 올린다 */
import { alpha, mixColor } from '../core/color.js';
import { mix } from '../core/number.js';
import { fillRounded, strokeRounded } from '../core/shape.js';
import { drawText } from '../core/text.js';
import { drawCardFigure } from './figures.js';

export function drawNoticeCard(ui, card) {
  const { ctx } = ui;
  const t = ui.tokens('notice-card');
  const { x, y, w, h, fresh } = card;
  const [from, to] = [card.wasDanger, card.danger].map((danger) => (danger ? [t.danger, t.dangerAlpha] : [t.body, t.bodyAlpha]));
  const radius = Math.min(t.radius, h / 2);
  ctx.save();
  ctx.globalAlpha *= card.alpha;
  ctx.translate(0, -(1 - card.slide) * (y + h + t.shadowBlur));
  ctx.save();
  ctx.shadowColor = alpha(ui.color.scrim, t.shadowAlpha);
  ctx.shadowBlur = t.shadowBlur;
  ctx.shadowOffsetY = t.shadowY;
  fillRounded(ctx, x, y, w, h, radius, alpha(mixColor(from[0], to[0], fresh), mix(from[1], to[1], fresh)));
  ctx.restore();
  strokeRounded(ctx, x, y, w, h, radius, alpha(t.rim, ui.night(t.rimAlpha, t.nightRimAlpha)), t.rimWidth);

  ctx.globalAlpha *= card.ink;
  const center = x + w / 2 + (card.side / 2) * (card.iconRight ? -1 : 1);
  if (card.icon) {
    const fromMiddle = (card.wide - card.picture) / 2;
    drawCardFigure(ctx, card.icon, x + w / 2 + fromMiddle * (card.iconRight ? 1 : -1), y + h / 2, card.picture / 2, card.color);
  }
  let top = y + (h - card.tall) / 2;
  for (const row of card.rows) {
    const line = row.size * t.line;
    // 숫자의 폭이 바뀌어도 앞 글자가 밀리지 않게 왼쪽을 붙인다
    drawText(ui, row.text, center - row.wide / 2, top + line / 2 + row.size * 0.364, { size: row.size, weight: row.weight, color: row.first ? card.color : card.subColor, plain: true });
    top += line;
  }
  ctx.restore();
}
