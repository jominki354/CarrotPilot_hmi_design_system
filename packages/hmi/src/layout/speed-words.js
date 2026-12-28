/* 속도 이유(vturn·cam·eco·curve·ramp)와 주행모드(연비·안전·일반·고속)는 뜻이 달라 자리를 따로 둔다 */

const DECELERATING = 2;

/** 지금 설정속도와 다르게 달리는 까닭과 그 속도 */
export function speedReason(ui) {
  const { frame } = ui;
  const t = ui.tokens('speed-reason');
  const o = frame.override;
  if (o?.active) {
    const label = (o.label || '').trim() || (o.colorMode === 3 ? 'vNAVI' : o.colorMode === 4 ? 'NAVI' : 'eco');
    const text = o.speedKph != null ? `${label} ${Math.round(o.speedKph)}` : label;
    return { text, color: o.colorMode === DECELERATING ? t.caution : t.color };
  }
  if (frame.curveSpeedKph == null) return null;
  return { text: `${frame.curveIsRamp ? 'ramp' : 'curve'} ${Math.round(frame.curveSpeedKph)}`, color: t.caution };
}

export function driveMode(ui) {
  const { frame, words } = ui;
  const t = ui.tokens('drive-mode');
  if (frame.carrotCruise) return { label: frame.carrotSteering ? 'Carrot+' : 'Carrot', color: t.carrot };
  const label = words.mode[frame.drivingMode];
  return label ? { label, color: t.mode } : null;
}
