/* DM 과 알림 카드가 함께 쓰는 그림. 같은 뜻은 어디서나 같은 그림이다. 원점은 그림 가운데, r 은 반지름 */
const TURN = Math.PI * 2;

/** 색만 칠하는 붓. 외곽선이 필요하면 grow 만큼 굵게 한 번 먼저 그린다 */
export function figurePen(ctx, grow = 0, under = null) {
  return {
    line(ink, width, trace) { ctx.strokeStyle = under || ink; ctx.lineWidth = width + grow * 2; ctx.beginPath(); trace(); ctx.stroke(); },
    fill(ink, trace) {
      ctx.fillStyle = under || ink;
      ctx.beginPath();
      trace();
      ctx.fill();
      if (under) { ctx.strokeStyle = under; ctx.lineWidth = grow * 2; ctx.stroke(); }
    },
  };
}

/** 핸들을 잡으라는 그림: 핸들과 양쪽 손 */
export function wheelShape(pen, ctx, r, color, hands) {
  pen.line(color, r * 0.22, () => ctx.arc(0, 0, r * 0.7, 0, TURN));
  pen.line(color, r * 0.18, () => { ctx.moveTo(-r * 0.66, r * 0.02); ctx.lineTo(r * 0.66, r * 0.02); ctx.moveTo(0, 0); ctx.lineTo(0, r * 0.66); });
  pen.fill(color, () => ctx.arc(0, r * 0.02, r * 0.22, 0, TURN));
  for (const side of [Math.PI, 0]) pen.line(hands, r * 0.36, () => ctx.arc(0, 0, r * 0.72, side - 0.3, side + 0.3));
}

/** 감긴 눈: 눈꺼풀과 속눈썹 세 가닥 */
export function closedEye(pen, ctx, r, color) {
  pen.line(color, r * 0.2, () => { ctx.moveTo(-r * 0.9, -r * 0.12); ctx.quadraticCurveTo(0, r * 0.66, r * 0.9, -r * 0.12); });
  for (const [x, y, dx, dy] of [[-0.58, 0.22, -0.2, 0.3], [0, 0.32, 0, 0.36], [0.58, 0.22, 0.2, 0.3]]) {
    pen.line(color, r * 0.17, () => { ctx.moveTo(r * x, r * y); ctx.lineTo(r * (x + dx), r * (y + dy)); });
  }
}

const CARD_LINE = 0.2; // 선 굵기는 DM 그림과 같다

const ring = (pen, ctx, r, color) => pen.line(color, r * CARD_LINE, () => ctx.arc(0, 0, r * 0.8, 0, TURN));
const chevron = (way) => (pen, ctx, r, color) => pen.line(color, r * 0.26, () => { ctx.moveTo(way * -r * 0.26, -r * 0.6); ctx.lineTo(way * r * 0.34, 0); ctx.lineTo(way * -r * 0.26, r * 0.6); });

const CARD_FIGURES = {
  info(pen, ctx, r, color) {
    ring(pen, ctx, r, color);
    pen.line(color, r * CARD_LINE, () => { ctx.moveTo(0, -r * 0.04); ctx.lineTo(0, r * 0.38); });
    pen.fill(color, () => ctx.arc(0, -r * 0.37, r * 0.13, 0, TURN));
  },
  no(pen, ctx, r, color) {
    ring(pen, ctx, r, color);
    pen.line(color, r * CARD_LINE, () => { ctx.moveTo(-r * 0.54, -r * 0.54); ctx.lineTo(r * 0.54, r * 0.54); });
  },
  warn(pen, ctx, r, color) {
    pen.line(color, r * CARD_LINE, () => { ctx.moveTo(0, -r * 0.8); ctx.lineTo(r * 0.88, r * 0.74); ctx.lineTo(-r * 0.88, r * 0.74); ctx.closePath(); });
    pen.line(color, r * CARD_LINE, () => { ctx.moveTo(0, -r * 0.22); ctx.lineTo(0, r * 0.2); });
    pen.fill(color, () => ctx.arc(0, r * 0.49, r * 0.12, 0, TURN));
  },
  eye(pen, ctx, r, color) {
    // 납작한 그림이라 조금 키우고, 속눈썹까지 넣은 가운데에 맞춘다
    ctx.translate(0, -r * 0.3);
    closedEye(pen, ctx, r * 1.15, color);
  },
  wheel: (pen, ctx, r, color) => wheelShape(pen, ctx, r, color, color),
  left: chevron(-1),
  right: chevron(1),
};

export function drawCardFigure(ctx, name, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  CARD_FIGURES[name](figurePen(ctx), ctx, r, color);
  ctx.restore();
}
