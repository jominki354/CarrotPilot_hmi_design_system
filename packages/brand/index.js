/* 화면이 쓰는 그림과 글꼴. 경로는 이 파일 기준이라 저장소가 어디에 놓여도 그대로 쓴다. */
const at = (file) => new URL(file, import.meta.url).href;

export const images = {
  carrot: at('./assets/carrot.png'),
  experimental: at('./assets/experimental.png'),
  carrotWheel: at('./assets/carrot-wheel.png'),
  carrotWheelCap: at('./assets/carrot-wheel-cap.png'),
  carrotWheelCritical: at('./assets/carrot-wheel-critical.png'),
  carrotWheelLane: at('./assets/carrot-wheel-lane.png'),
};

export const fontFamily = 'Pretendard Variable';

let fontReady = null;
/** 글꼴을 한 번만 불러온다. fonts.css 를 넣지 않은 페이지에서도 화면 글자가 같은 모양이 된다. */
export function loadFont() {
  fontReady ??= (async () => {
    const face = new FontFace(fontFamily, `url("${at('./fonts/PretendardVariable.woff2')}") format("woff2-variations")`, { weight: '45 920' });
    document.fonts.add(await face.load());
  })();
  return fontReady;
}
