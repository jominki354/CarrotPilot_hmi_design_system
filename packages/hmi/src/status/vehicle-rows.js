/* C4 오른쪽 열의 차량 값 (OBD). OBD 장치를 쓰는 차에서만 보인다 */
import { alpha } from '../core/color.js';
import { num } from '../core/number.js';
import { font } from '@carrot-hmi/tokens';

const SCALE = 1.16; // 원본의 C4 글자 배율
const BASELINE = 0.88;
const FIRST = 72;
const PITCH = 30;
const RIGHT = 534;
const VALUE = 23;
const SMALL = 16;
const UNIT = 8;
const MOST = 6;

const round = (v) => String(Math.round(v));
const average = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
const first = (...values) => values.map((v) => num(v, null)).find((v) => v !== null) ?? null;

function rows(obd, t) {
  const out = [];
  const add = (value, unit, color, extra) => out.push({ value, unit, color, size: VALUE, ...extra });
  if (obd.profile === 'ev') {
    const volt = first(obd.packVoltage, obd.packVoltageV);
    const power = first(obd.packPower, obd.powerKw);
    const heat = first(obd.battTempMax, obd.battTempC);
    if (volt > 0) add(round(volt), 'V', t.battery);
    if (power !== null) {
      const regen = Math.round(power) < 0;
      const color = regen ? t.regen : t.battery;
      const limit = regen ? first(obd.availChargePower, obd.availChargeKw) : first(obd.availDischargePower, obd.availDischargeKw);
      add(round(power), 'kW', color);
      if (limit > 0) add(`${regen ? '-' : ''}${round(limit)}`, 'max', color, { size: SMALL, faint: true });
    }
    if (heat !== null) add(round(heat), '°C', t.battery);
  }
  const tires = (Array.isArray(obd.tires) ? obd.tires : []).map((tire, i) => ({
    name: ['FL', 'FR', 'RL', 'RR'][i],
    psi: num(typeof tire === 'number' ? tire : tire?.pressurePsi, null),
    heat: num(tire?.temperatureC, null),
  }));
  const known = tires.filter((tire) => tire.psi !== null);
  if (known.length) {
    const low = known.reduce((a, b) => (b.psi < a.psi ? b : a));
    if (low.psi < 31) add(low.psi.toFixed(1), low.name, t.tireLow, { unitColor: t.tireLow });
    else add(average(known.map((tire) => tire.psi)).toFixed(1), 'psi', t.tire);
  }
  const heats = tires.map((tire) => tire.heat).filter((v) => v !== null);
  if (heats.length) add(round(average(heats)), '°C', t.tire);
  return out.slice(0, MOST);
}

/** 원본 글자: 오른쪽 아래 그림자와 1px 검은 테두리 */
function legacyText(ui, text, right, baseline, size, color, strength, border, shadow) {
  const { ctx } = ui;
  ctx.save();
  ctx.font = `${font.weight.label} ${size * SCALE}px ${font.family}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha *= strength;
  ctx.fillStyle = ui.color.scrim;
  ctx.fillText(text, right + shadow, baseline + shadow);
  for (let i = 0; border && i < 8; i++) ctx.fillText(text, right + Math.cos((i * Math.PI) / 4) * border, baseline + Math.sin((i * Math.PI) / 4) * border);
  ctx.fillStyle = alpha(color, 1);
  ctx.fillText(text, right, baseline);
  const { width } = ctx.measureText(text);
  ctx.restore();
  return width;
}

export function vehicleRows(ui, t) {
  const { frame, options } = ui;
  if (!frame.started || !frame.obd || !String(options.params?.ObdBleAddress || '')) return;
  rows(frame.obd, t).forEach((row, i) => {
    const height = row.size * SCALE;
    const baseline = FIRST + PITCH * i - height / 2 + height * BASELINE;
    const unitWidth = legacyText(ui, row.unit, RIGHT, baseline, UNIT, row.unitColor || t.unit, row.faint ? 0.55 : row.unitColor ? 1 : 0.92, 0, 1);
    legacyText(ui, row.value, RIGHT - unitWidth - 1, baseline, row.size, row.color, row.faint ? 0.55 : 1, 1, 2);
  });
}
