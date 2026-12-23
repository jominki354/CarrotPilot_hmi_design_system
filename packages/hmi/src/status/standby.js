import { fillCircle } from '../core/shape.js';
import { drawText } from '../core/text.js';

export const standbyMeta = {
  id: 'standby', name: '시동 대기', group: 'status', devices: ['c3', 'c4'], tokens: ['standby'],
  summary: '시동 전에 보이는 한 줄 안내입니다.',
};

export function drawStandby(ui) {
  const { frame, big, screen, words } = ui;
  const t = ui.tokens('standby');
  const text = (frame.ignition ? words.blocked : words.standby)[ui.device];
  const style = { size: t.size, color: t.color, align: 'center' };
  if (big) drawText(ui, text, screen.width / 2, screen.height / 2, style);
  else {
    const lines = text.split('\n');
    const first = screen.height / 2 + t.size * 0.35 - ((lines.length - 1) * t.lineHeight) / 2;
    lines.forEach((line, i) => drawText(ui, line, screen.contentWidth / 2, first + i * t.lineHeight, style));
  }
  if (!frame.recording) return;
  if (big) fillCircle(ui.ctx, screen.padX + t.dot, screen.height - screen.padY - t.dot, t.dot, t.recording);
  else fillCircle(ui.ctx, t.dotInset, screen.height - t.dotInset, t.dot, t.recording);
}
