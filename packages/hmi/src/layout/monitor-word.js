const WORDS = { idle: 'DM', tracking: 'DM FACE', warning: 'DM ALERT', wheel: 'DM HANDS', searching: 'DM FACE', waiting: 'DM CHECK' };

export function monitorState(frame) {
  const state = frame.dm?.state;
  return state && state !== 'none' ? state : 'idle'; // 살피지 않을 때도 같은 자리에 어둡게 남는다
}
export const monitorWord = (state) => WORDS[state] || '';
