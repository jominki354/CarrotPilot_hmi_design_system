import { button, groupBy, make, press } from './dom.js';

/** 주행 기록과 샘플 장면 목록 */
export function createSourceList(root, { scenes, clips }, onSelect) {
  const buttons = new Map();

  const item = (kind, { id, title }, text, media) => {
    const element = button('', 'sim-source', () => onSelect(kind, id));
    const words = make('span', 'sim-source__text', make('strong', '', title), make('span', '', text));
    element.replaceChildren(...(media ? [media] : []), words);
    buttons.set(`${kind}|${id}`, element);
    return make('li', '', element);
  };

  const section = (title, items) => {
    const heading = make('h3', '', title);
    return make('section', 'sim-group', heading, make('ul', 'sim-list', ...items));
  };

  const poster = (clip) => {
    const image = make('img', 'sim-source__poster');
    Object.assign(image, { src: clip.poster, alt: '', width: 72, height: 45, loading: 'lazy' });
    return image;
  };

  root.append(
    make('p', 'sim-note', '샘플 장면의 표시는 영상 위에 만들어 넣은 값입니다. 실제 주행에서 나온 값이 아닙니다.'),
    ...groupBy(scenes, 'group').map(([title, list]) => section(title, list.map((scene) => item('scene', scene, scene.look)))),
    section('주행 기록', clips.map((clip) => item('clip', clip, clip.summary, poster(clip)))),
  );

  return {
    select({ scene, clip }) {
      const current = scene ? `scene|${scene}` : `clip|${clip}`;
      for (const [key, element] of buttons) press(element, key === current);
    },
  };
}
