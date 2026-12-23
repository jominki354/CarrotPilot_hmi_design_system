import { alpha } from '../core/color.js';

export const scrimMeta = {
  id: 'scrim', name: '위아래 음영', group: 'road', devices: ['c3', 'c4'], tokens: ['scrim'],
  summary: '글자가 모이는 위아래를 경계 없이 살짝 눌러 줍니다. 앞길이 있는 가운데는 건드리지 않습니다.',
};

export function drawScrim(ui, width, height) {
  const { ctx } = ui;
  const t = ui.tokens('scrim');
  const fade = (edge, inner) => {
    const gradient = ctx.createLinearGradient(0, edge, 0, inner);
    for (let i = 0; i <= t.steps; i++) {
      const u = i / t.steps;
      gradient.addColorStop(u, alpha(t.color, t.strength * (0.5 + 0.5 * Math.cos(Math.PI * u))));
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, Math.min(edge, inner), width, Math.abs(inner - edge));
  };
  fade(0, height * t.topReach);
  fade(height, height * (1 - t.bottomReach));
}
