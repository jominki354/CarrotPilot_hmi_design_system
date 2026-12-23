const WORDS = { tracking: 'DM FACE', warning: 'DM ALERT', wheel: 'DM HANDS', searching: 'DM FACE', waiting: 'DM CHECK' };

export function monitorState(frame) {
  const state = frame.dm?.state;
  return state && state !== 'none' ? state : null;
}
export const monitorWord = (state) => WORDS[state] || '';
