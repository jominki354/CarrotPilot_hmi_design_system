export const find = (selector, parent = document) => parent.querySelector(selector);

export function make(tag, className, ...children) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
}

export function button(label, className, onClick) {
  const element = make('button', className, label);
  element.type = 'button';
  element.addEventListener('click', onClick);
  return element;
}

export const press = (element, pressed) => element.setAttribute('aria-pressed', String(pressed));

/** 순서를 지키며 group 값이 같은 것끼리 묶는다 */
export const groupBy = (items, key) => [...Map.groupBy(items, (item) => item[key])];
