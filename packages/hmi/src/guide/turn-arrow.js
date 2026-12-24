/* 회전 안내 그림. 어두운 외곽선을 먼저, 색을 그 위에 그린다. 좌표는 그림 크기를 1 로 본 값 */
import { fillArrowHead } from '../core/shape.js';
import { drawText, measureText, outlineColor, outlineWidth, weight } from '../core/text.js';

const LEFT = -1;
const RIGHT = 1;
/** 그림 크기 대비 줄기 굵기. 멀리서도 방향이 먼저 읽히게 도로 표지만큼 굵다 */
const STEM = 0.2;
const turn = (d) => ({ line: [[-d * 0.28, 0.46], [-d * 0.28, 0.02], [-d * 0.18, -0.08], [d * 0.08, -0.08]], tip: [d * 0.42, -0.08], direction: [d, 0], head: [0.4, 0.3] });
// 옆으로 비켜 그대로 나아간다. 꺾는 회전과 한눈에 갈리게 촉이 위를 본다
const lane = (d) => ({ line: [[-d * 0.24, 0.46], [-d * 0.24, 0.24], [d * 0.1, 0], [d * 0.1, -0.18]], tip: [d * 0.1, -0.5], direction: [0, -1], head: [0.38, 0.29] });
const STRAIGHT = { line: [[0, 0.44], [0, -0.22]], tip: [0, -0.46], direction: [0, -1], head: [0.28, 0.24] };
const UTURN = { uturn: true, tip: [-0.22, 0.46], direction: [0, 1], head: [0.34, 0.27] };

const ARROWS = { 1: turn(LEFT), 2: turn(RIGHT), 3: lane(LEFT), 4: lane(RIGHT), 7: UTURN };
const TOLLGATE = 6;
const DESTINATION = 8;

export function drawTurnArrow(ui, code, cx, cy, size, color, word) {
  const { ctx } = ui;
  if (code === TOLLGATE || code === DESTINATION) {
    const text = code === TOLLGATE ? 'TG' : ui.words.destination;
    const wordSize = word.size * Math.min(1, word.width / measureText(ctx, text, word.size, weight.value));
    drawText(ui, text, cx, cy + wordSize * 0.35, { size: wordSize, weight: weight.value, color, align: 'center' });
    return;
  }
  const arrow = ARROWS[code] || STRAIGHT;
  const edge = outlineWidth(ui, size);
  for (const grow of [edge, 0]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = grow ? outlineColor(ui) : ui.ink(color);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = size * STEM + grow * 2;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (arrow.uturn) {
      ctx.moveTo(0.3 * size, 0.46 * size + grow);
      ctx.lineTo(0.3 * size, -0.12 * size);
      ctx.arc(0.04 * size, -0.12 * size, 0.26 * size, 0, Math.PI, true);
      ctx.lineTo(-0.22 * size, 0.18 * size);
    } else {
      arrow.line.forEach(([x, y], i) => (i ? ctx.lineTo(x * size, y * size) : ctx.moveTo(x * size, y * size + grow))); // 자른 밑동에도 외곽선을 두른다
    }
    ctx.stroke();
    fillArrowHead(ctx, arrow.tip[0] * size, arrow.tip[1] * size, ...arrow.direction, arrow.head[0] * size, arrow.head[1] * size);
    if (grow) {
      ctx.lineWidth = grow * 2;
      ctx.stroke();
    }
    ctx.restore();
  }
}
