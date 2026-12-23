import { button, make, press } from './dom.js';

/** 부품마다 보이기 칸과 '이것만' 단추를 둔다 */
export function createPartList(root, { components, groups }, { onToggle, onSolo, onReset }) {
  const rows = new Map();

  const row = ({ id, name, summary, devices }) => {
    const check = make('input');
    check.type = 'checkbox';
    check.addEventListener('change', () => onToggle(id, check.checked));
    const label = make('label', 'sim-part__label', check, make('span', '', name));
    label.title = summary ?? '';
    if (devices?.length === 1) label.append(make('small', '', devices[0].toUpperCase()));
    const solo = button('이것만', 'sim-solo', () => onSolo(id));
    solo.setAttribute('aria-label', `${name}만 보기`);
    const element = make('li', 'sim-part', label, solo);
    rows.set(id, { element, check, solo });
    return element;
  };

  const reset = button('모두 보기', 'sim-button', onReset);
  root.append(
    reset,
    ...groups.map(({ id, name }) => make(
      'section',
      'sim-group',
      make('h3', '', name),
      make('ul', 'sim-list', ...components.filter(({ group }) => group === id).map(row)),
    )),
  );

  return {
    update({ hidden, solo }) {
      reset.disabled = !solo && hidden.size === 0;
      for (const [id, { element, check, solo: soloButton }] of rows) {
        check.checked = !hidden.has(id);
        press(soloButton, id === solo);
        element.classList.toggle('is-dimmed', solo ? id !== solo : hidden.has(id));
      }
    },
  };
}
