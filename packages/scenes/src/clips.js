const file = (path) => new URL(`../clips/${path}`, import.meta.url).href;

/** 기록은 모두 20 Hz, 60초다. 영상 속 다른 차의 번호판은 가려져 있다. */
const clip = (id, title, summary) => ({
  id,
  title,
  summary,
  duration: 60,
  replay: file(`${id}/replay.json`),
  video: file(`${id}/video.mp4`),
  poster: file(`${id}/poster.jpg`),
});

export const clips = [
  clip('day', '주간 간선도로', '앞차를 따라 여러 차로 도로를 달린다. 끝에서 교차로를 지난다'),
  clip('city', '공사 구간 정체', '색깔 유도선과 공사 방호벽을 지나 앞차 뒤에 멈춘다'),
  clip('multilane', '흐린 날 여러 차로', '옆 차로의 차가 많고, 뒤쪽에서 차로가 갈라진다'),
  clip('night', '야간 도로', '가로등과 맞은편 전조등이 있는 밤길을 달린다'),
  clip('curve', '주간 도심 굽은 길', '교차로와 굽은 길을 지나며 옆 차로에 차가 많다'),
  clip('stop', '저녁 신호 대기', '앞차 바로 뒤에 서 있다가 신호가 바뀌면 출발한다'),
];

export function clipInfo(id) {
  const info = clips.find((item) => item.id === id);
  if (!info) throw new Error(`없는 클립입니다: ${id}`);
  return info;
}
