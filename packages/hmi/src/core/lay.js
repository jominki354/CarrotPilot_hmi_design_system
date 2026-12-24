/* 길 위에 살짝 눕힌 그림. 세로로 눌리고 위로 갈수록 조금 좁다. 기기는 글자 윤곽과 꼭짓점을 기울여 굽는다 */
import { mix } from './number.js';

const boards = new Map();

/** size 크기의 판에 paint 로 그린 뒤 눕혀 놓는다. middle 은 판의 가로 가운데, top 은 위 끝, tall 은 눕힌 뒤 높이다 */
export function drawLaid(ui, name, [width, height], { middle, top, tall, far, near }, paint) {
  if (!boards.has(name)) boards.set(name, document.createElement('canvas'));
  const board = boards.get(name);
  board.width = width;
  board.height = height;
  paint(board.getContext('2d'));
  for (let row = 0; row < tall; row++) {
    const w = width * mix(far, near, row / tall);
    ui.ctx.drawImage(board, 0, (row * height) / tall, width, height / tall, middle - w / 2, top + row, w, 1.02);
  }
}
