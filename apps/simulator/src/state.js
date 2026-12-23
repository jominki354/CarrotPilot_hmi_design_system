/*
 * 주소에 남기는 상태.
 *   device=c3|c4|both  scene=장면 id 또는 clip=클립 id  t=시작부터 초
 *   light=auto|bright|dark  밖의 밝기. auto 는 기록과 장면 그대로
 *   lang=ko|en|zh  speed=0.5|1|2  play=0|1  hide=부품,부품  only=부품
 */
const DEVICES = ['c3', 'c4', 'both'];
const LANGS = ['ko', 'en', 'zh'];
const LIGHTS = ['auto', 'bright', 'dark'];
const SPEEDS = [0.5, 1, 2];
const DEFAULT_SCENE = 'motion';

/** '이것만 보기'에서도 함께 그리는 배경 */
const BACKDROP = ['camera', 'scrim'];

const oneOf = (list, value, fallback) => (list.includes(value) ? value : fallback);

export function readState(search, { isScene, isClip, isPart, playing }) {
  const query = new URLSearchParams(search);
  const clip = isClip(query.get('clip')) ? query.get('clip') : null;
  const scene = isScene(query.get('scene')) ? query.get('scene') : null;
  const play = query.get('play');
  return {
    device: oneOf(DEVICES, query.get('device'), 'c3'),
    clip: scene ? null : clip,
    scene: scene ?? (clip ? null : DEFAULT_SCENE),
    t: Math.max(0, Number(query.get('t')) || 0),
    lang: oneOf(LANGS, query.get('lang'), 'ko'),
    light: oneOf(LIGHTS, query.get('light'), 'auto'),
    speed: oneOf(SPEEDS, Number(query.get('speed')), 1),
    playing: play === null ? playing : play === '1',
    hidden: new Set((query.get('hide') ?? '').split(',').filter(isPart)),
    solo: isPart(query.get('only')) ? query.get('only') : null,
  };
}

/** 기본값은 빼서 주소를 짧게 둔다. 재생 중에는 시각을 남기지 않는다. */
export function writeState(state, seconds) {
  const query = new URLSearchParams({ device: state.device });
  if (state.scene) query.set('scene', state.scene);
  else query.set('clip', state.clip);
  if (!state.playing) {
    if (seconds) query.set('t', String(Number(seconds.toFixed(2))));
    query.set('play', '0');
  }
  if (state.lang !== 'ko') query.set('lang', state.lang);
  if (state.light !== 'auto') query.set('light', state.light);
  if (state.speed !== 1) query.set('speed', String(state.speed));
  if (state.hidden.size) query.set('hide', [...state.hidden].join(','));
  if (state.solo) query.set('only', state.solo);
  return `?${query.toString().replaceAll('%2C', ',')}`;
}

/** 렌더러에 넘기는 only·hide */
export function visibleParts({ hidden, solo }) {
  if (!solo) return hidden.size ? { hide: [...hidden] } : {};
  const backdrop = BACKDROP.filter((id) => !hidden.has('camera') && !hidden.has(id));
  return { only: [...new Set([...backdrop, solo])] };
}
