/*
 * eGPU · Jetson 상태. 문구는 레거시 그대로다.
 *   active 일하는 중 · ready 준비됨 · loading 준비 중 · compile_pending, not_compiled 할 일 남음 · error 오류
 */
export function computeState(ui, source = ui.frame.egpu) {
  if (!source) return null;
  const t = ui.tokens('compute-badge');
  const info = typeof source === 'object' ? source : { label: source };
  const state = String(info.state || info.status || ui.frame.egpuState || 'active');
  let label = String(info.label || info.text || 'eGPU');
  if (label === 'eGPU') label = { compile_pending: 'eGPU REBOOT', error: 'eGPU ERROR' }[state] || label;
  const color = { error: t.error, loading: t.busy, compile_pending: t.busy, not_compiled: t.busy, ready: t.ready }[state] || t.active;
  return { label, state, color };
}
