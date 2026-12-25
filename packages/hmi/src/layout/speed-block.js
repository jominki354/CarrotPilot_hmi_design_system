/*
 * 왼쪽 아래 속도 묶음. 현재속도·설정속도·속도 이유·기어·차간·DM 의 자리를 한 번에 정한다.
 * C3  설정속도와 이유 / 현재속도와 세로 차간 막대, 그 옆 위쪽에 주행모드 / 기어·DM
 * C4  설정속도와 이유 / 현재속도 / 기어·주행모드·눕힌 차간 막대
 */
import { digitWidth, measureText, weight } from '../core/text.js';
import { num } from '../core/number.js';
import { driveColor, hasSetSpeed, hysteresis } from '../core/state.js';
import { monitorState, monitorWord } from './monitor-word.js';
import { driveMode, speedReason } from './speed-words.js';

/** 100 근처에서 칸 수가 오락가락하지 않게 99.5 에 넓히고 94.5 아래에서 좁힌다 */
export const speedSlots = (ui) => {
  const kph = num(ui.frame.speedKph);
  return hysteresis(ui.memory, 'wideSpeed', kph >= 99.5, kph < 94.5) ? 3 : 2;
};

export function layoutSpeedBlock(ui) {
  const { ctx, frame, big, screen } = ui;
  const block = ui.tokens('speed-block');
  const speedT = ui.tokens('speed');
  const setT = ui.tokens('set-speed');
  const reasonT = ui.tokens('speed-reason');
  const modeT = ui.tokens('drive-mode');
  const gapT = ui.tokens('gap-bar');
  const cap = (size) => size * block.cap;

  const x = big ? screen.padX : block.x;
  const baseline = screen.height - (big ? screen.speedBottom : block.bottom);
  const speedY = baseline - block.row;
  const heroSize = !big && num(frame.speedKph) >= 99.5 ? speedT.sizeWide : speedT.size;
  const setY = speedY - cap(big ? speedT.size : block.liftBase) - block.lift;
  const slots = speedSlots(ui);

  const speedText = String(Math.round(num(frame.speedKph)));
  const speed = { text: speedText, x, y: speedY, size: heroSize, w: speedText.length * digitWidth(ctx, heroSize, weight.value) };

  const known = hasSetSpeed(frame);
  const setText = known ? String(Math.round(frame.setSpeedKph)) : '--';
  const setSpeed = { text: setText, known, x, y: setY, size: setT.size, w: setText.length * digitWidth(ctx, setT.size, weight.value), color: known ? driveColor(ui) : setT.off };

  // C4 는 좁아서 자동 방향지시등 안내가 뜨는 동안 이유가 자리를 내준다
  const why = !big && frame.indicator?.text1 ? null : speedReason(ui);
  const reason = why && { ...why, x: x + setSpeed.w + reasonT.gap, y: setY, size: reasonT.size, w: measureText(ctx, why.text, reasonT.size, weight.text) };

  const gearText = frame.gear || 'D';
  const gear = { text: gearText, x, y: baseline, size: modeT.size, w: measureText(ctx, gearText, modeT.size, weight.value) };
  const side = x + slots * digitWidth(ctx, speedT.size, weight.value) + gapT.offset; // 현재속도 바로 오른쪽
  const hasGap = frame.gap != null;
  const modeInfo = driveMode(ui);
  const modeAt = big
    ? { x: hasGap ? side + gapT.width + modeT.gap : side, y: speedY - cap(speedT.size) + cap(modeT.size) }
    : { x: x + gear.w + modeT.gap, y: baseline };
  const mode = modeInfo && { ...modeInfo, ...modeAt, size: modeT.size, w: measureText(ctx, modeInfo.label, modeT.size, weight.text) };
  const rowEnd = mode && !big ? mode.x + mode.w : gear.x + gear.w;

  let gap = null;
  if (hasGap) {
    gap = big
      ? { vertical: true, x: side, y: speedY - cap(speedT.size), w: gapT.width, h: cap(speedT.size) }
      : { vertical: false, x: rowEnd + gapT.offset, y: baseline - cap(modeT.size) / 2 - gapT.height / 2, w: gapT.width * 4 + gapT.gap * 3, h: gapT.height };
  }

  let monitor = null;
  const state = big ? monitorState(frame) : null;
  if (state) {
    const t = ui.tokens('driver-monitor');
    const word = monitorWord(state);
    monitor = { state, word, r: t.radius, x: rowEnd + t.gap + t.radius, y: baseline - cap(modeT.size) / 2, w: t.radius * 2 + t.wordGap + measureText(ctx, word, t.wordSize, weight.text) };
  }
  return { speed, setSpeed, reason, gear, mode, gap, monitor, slots, baseline };
}

/** 도로 그림을 덜어낼 자리 */
export function speedBlockAreas(ui) {
  const block = layoutSpeedBlock(ui);
  const { cap } = ui.tokens('speed-block');
  const pad = ui.tokens('road-layer').textPad;
  const areas = [block.speed, block.setSpeed, block.reason, block.gear, block.mode].filter(Boolean)
    .map((e) => ({ x: e.x - pad, y: e.y - e.size * cap - pad, w: e.w + pad * 2, h: e.size * cap + pad * 2 }));
  const { gap, monitor } = block;
  if (gap) areas.push({ x: gap.x - pad, y: gap.y - pad, w: gap.w + pad * 2, h: gap.h + pad * 2 });
  if (monitor) areas.push({ x: monitor.x - monitor.r - pad, y: monitor.y - monitor.r - pad, w: monitor.w + pad * 2, h: monitor.r * 2 + pad * 2 });
  return areas;
}
