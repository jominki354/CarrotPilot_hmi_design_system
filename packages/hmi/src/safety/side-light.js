import { alpha } from '../core/color.js';
import { drawGlow } from '../core/glow.js';
import { easeOut, stay } from '../core/motion.js';
import { clamp } from '../core/number.js';
import { linearFade } from '../core/shape.js';
import { blindspotColor, blindspotOn } from '../core/state.js';
import { motion } from '@carrot-hmi/tokens';

export const sideLightMeta = {
  id: 'side-light', name: '옆빛', group: 'safety', devices: ['c3', 'c4'], tokens: ['side-light'],
  summary: '화면 양옆에서 번지는 빛. 방향지시등은 초록으로 깜박이고, BSD 는 노랑이나 빨강으로 켜져 있습니다.',
};

/** 방향지시등의 밝기. 화면에서 되풀이되는 움직임은 이것뿐이다 */
function blinker(time) {
  const u = ((time * motion.blinkerHz) % 1) / motion.blinkerDuty;
  return { progress: clamp(u, 0, 1), strength: u < 1 ? Math.sin(u * Math.PI) : 0 };
}

export function drawSideLight(ui, width, height) {
  const { ctx, frame, time } = ui;
  const t = ui.tokens('side-light');
  const blink = blinker(time);
  for (const [name, direction] of [['left', -1], ['right', 1]]) {
    const source = frame.blindspot?.[name];
    const spot = stay(ui, `side:${name}`, blindspotOn(frame, name) ? source || { oem: true } : null);
    const blinking = !!frame[`${name}Blinker`];
    // 차가 옆에 있다는 사실이 방향지시등보다 먼저다. 사라지는 중에는 방향지시등에 자리를 넘긴다
    const warn = spot && (spot.on || !blinking);
    if (!warn && !blinking) continue;
    const color = warn ? blindspotColor(ui, spot.data) : t.blinker;
    const strength = warn ? t.blindspotAlpha * spot.k : blink.strength > 0.02 ? t.blinkerAlpha * blink.strength : 0;
    if (strength <= 0.01) continue;

    const edge = direction < 0 ? 0 : width;
    // 옆 차가 뒤에서 다가와 앞으로 빠지듯, 켜질 때 아래에서 차오르고 꺼질 때 위로 빠져나간다
    const moving = warn && spot.p !== null;
    const u = moving ? easeOut(spot.p) : 0;
    const center = moving ? (spot.on ? 0.92 - 0.42 * u : 0.5 - 0.42 * u) : 0.5;
    const stretch = moving ? (spot.on ? 0.45 + 0.55 * u : 1 - 0.5 * u) : 1;
    ctx.save();
    drawGlow(ctx, edge, height * center, t.reach, height * 0.56 * stretch, color, strength * (warn ? 1.05 : 0.95));
    if (moving) drawGlow(ctx, edge, height * (spot.on ? 1 - 0.85 * u : 0.5 - 0.5 * u), t.reach * 0.62, height * 0.2, color, t.passAlpha * Math.sin(Math.PI * Math.min(1, spot.p + 0.08)));
    if (!warn && !ui.calm) drawGlow(ctx, edge - direction * (1 - easeOut(blink.progress)) * t.reach * 1.5, height / 2, t.reach * 0.55, height * 0.3, color, t.sweepAlpha * blink.strength);
    const top = height * (center - 0.38 * stretch);
    const reach = height * 0.76 * stretch;
    const side = alpha(color, Math.min(0.95, strength * 1.9));
    ctx.fillStyle = linearFade(ctx, 0, top, 0, top + reach, [[0, alpha(color, 0)], [0.28, side], [0.5, alpha(color, Math.min(1, strength * 2.1))], [0.72, side], [1, alpha(color, 0)]]);
    ctx.fillRect(direction < 0 ? 0 : width - t.rim, top, t.rim, reach);
    ctx.restore();
  }
}
