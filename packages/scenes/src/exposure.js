/* 카메라 밝기만 바꾼다. 위에 그리는 표시는 손대지 않는다. */
let context = null;

/** exposure 1 이면 영상을 그대로, 아니면 밝기를 바꾼 복사본(캔버스)을 돌려준다. 복사본은 하나를 돌려쓴다. */
export function exposeVideo(video, exposure) {
  if (!video || exposure === 1 || video.readyState < 2) return video;
  context ??= document.createElement('canvas').getContext('2d');
  const { canvas } = context;
  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }
  context.filter = `brightness(${exposure.toFixed(3)})`;
  context.drawImage(video, 0, 0);
  return canvas;
}
