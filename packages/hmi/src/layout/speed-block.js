/*
 * 왼쪽 아래 속도 묶음. 현재속도·설정속도·속도 이유·기어·차간·DM 의 자리를 한 번에 정한다.
 * C3  세로 차간 막대, 이유와 작은 설정속도를 위아래로, 맨 오른쪽에 현재속도 / 기어·주행모드·DM
 *     현재속도가 세 자리가 되면 빈 오른쪽으로만 늘어나 아무것도 밀리지 않는다
 * C4  설정속도와 이유 / 현재속도 / 기어·주행모드·눕힌 차간 막대
 */
import { digitWidth, measureSnug, measureText, weight } from '../core/text.js';
import { num } from '../core/number.js';
import { driveColor, hasSetSpeed, hysteresis } from '../core/state.js';
import { monitorState, monitorWord } from './monitor-word.js';
import { layoutNoticeCards } from './notice-cards.js';
import { driveMode, speedReason } from './speed-words.js';

/** 100 근처에서 칸 수가 오락가락하지 않게 99.5 에 넓히고 94.5 아래에서 좁힌다 */
export const speedSlots = (ui) => {
  const kph = num(ui.frame.speedKph);
  return hysteresis(ui.memory, 'wideSpeed', kph >= 99.5, kph < 94.5) ? 3 : 2;
};

const measureCells = (ctx, text, size, fontWeight) => text.length * digitWidth(ctx, size, fontWeight);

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
  const baseline = screen.height - (big ? screen.bottom : block.bottom);
  const speedY = baseline - block.row;
  const slots = speedSlots(ui);
  const heroSize = !big && slots === 3 ? speedT.sizeWide : speedT.size;

  const speedText = String(Math.round(num(frame.speedKph)));
  // C3 는 막대와 현재속도 사이의 한 칸에 이유와 설정속도를 쌓는다. 칸 폭이 정해져 있어 글자가 바뀌어도 현재속도가 밀리지 않는다
  const sideX = big ? x + gapT.width + gapT.offset : x;
  const sideW = big ? block.sideDigits * digitWidth(ctx, setT.size, weight.value) : 0;
  const speedW = (big ? measureSnug : measureCells)(ctx, speedText, heroSize, weight.value);
  const speed = { text: speedText, x: big ? sideX + sideW + block.side : x, y: speedY, size: heroSize, w: speedW };
  const setY = big ? speedY : speedY - cap(block.liftBase) - block.lift;
  const known = hasSetSpeed(frame);
  const setText = known ? String(Math.round(frame.setSpeedKph)) : '--';
  // C4 는 세 자리를 조금 작게 적어 옆의 이유가 밀리지 않는다
  const setSize = !big && setText.length > 2 ? setT.sizeWide : setT.size;
  const setSlot = 2 * digitWidth(ctx, setT.size, weight.value) + (block.setSlack ?? 0);
  const setW = (big ? measureCells : measureSnug)(ctx, setText, setSize, weight.value);
  const setSpeed = { text: setText, known, x: sideX, y: setY, size: setSize, w: setW, color: known ? driveColor(ui) : setT.off };

  const reasonAt = (text) => {
    const w = measureText(ctx, text, reasonT.size, weight.text);
    if (!big) return { x: x + setSlot + reasonT.gap, y: setY, size: reasonT.size, w };
    // 긴 이유는 칸에 맞춰 조금 줄인다. 2px 단위라 숫자가 바뀔 때마다 글자를 새로 굽지 않는다
    const size = w > sideW ? Math.floor((reasonT.size * sideW) / w / 2) * 2 : reasonT.size;
    return { x: sideX, y: setY - cap(setT.size) - block.stack, size, w: (w * size) / reasonT.size };
  };
  // C4 는 좁아서 작은 카드가 뜨는 동안 이유가 자리를 내준다
  const why = !big && layoutNoticeCards(ui).small ? null : speedReason(ui);
  const reason = why && { ...why, ...reasonAt(why.text) };

  const gearText = frame.gear || 'D';
  const gear = { text: gearText, x, y: baseline, size: modeT.size, w: measureText(ctx, gearText, modeT.size, weight.value) };
  const modeInfo = driveMode(ui);
  const mode = modeInfo && { ...modeInfo, x: x + gear.w + modeT.gap, y: baseline, size: modeT.size, w: measureText(ctx, modeInfo.label, modeT.size, weight.text) };
  const rowEnd = mode ? mode.x + mode.w : gear.x + gear.w;

  let gap = null;
  if (frame.gap != null) {
    gap = big
      ? { vertical: true, x, y: speedY - cap(speedT.size), w: gapT.width, h: cap(speedT.size) }
      : { vertical: false, x: rowEnd + gapT.offset, y: baseline - cap(modeT.size) / 2 - gapT.height / 2, w: gapT.width * 4 + gapT.gap * 3, h: gapT.height };
  }

  let monitor = null;
  const state = big ? monitorState(frame) : null;
  if (state) {
    const t = ui.tokens('driver-monitor');
    const word = monitorWord(state);
    monitor = { state, word, baseline, r: t.radius, x: rowEnd + t.gap + t.radius, y: baseline - cap(modeT.size) / 2, w: t.radius * 2 + t.wordGap + measureText(ctx, word, t.wordSize, weight.text) };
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
