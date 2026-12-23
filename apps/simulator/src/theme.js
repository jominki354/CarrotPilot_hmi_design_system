/** 문서와 같은 밝기 설정을 쓴다 */
const KEY = 'carrot-hmi-docs-theme';

export function setupTheme(button) {
  const root = document.documentElement;
  const show = () => { button.textContent = root.dataset.theme === 'light' ? '다크로 보기' : '라이트로 보기'; };
  button.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    try {
      localStorage.setItem(KEY, root.dataset.theme);
    } catch { /* 저장할 수 없으면 이번 화면에서만 바뀐다 */ }
    show();
  });
  show();
}
