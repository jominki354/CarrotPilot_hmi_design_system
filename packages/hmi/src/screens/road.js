/*
 * 도로 위 그림. 아래에서 위로 이 순서로만 쌓는다.
 *   도로 경계 · 차선 · 경로 · 커브 벽 · 타이어 궤적 → BSD → 정지 콘 → 주행 방식 빛 → 끼어들 차의 길 → 앞차
 *   → 주행 상태 문구 → 레이더 → TF → 앞앞차 → 쏠림 눈금
 * 글자끼리는 먼저 그린 쪽이 자리를 갖는다(taken).
 */
import { drawThinned } from '../core/layer.js';
import { lingering, phase, stay } from '../core/motion.js';
import { blindspotSeen, isDriving, isLeavingLane } from '../core/state.js';
import { drawGuideLight } from '../guide/lane-mode.js';
import { layoutNoticeCards } from '../layout/notice-cards.js';
import { drawBlindspot } from '../safety/blindspot.js';
import { drawCurveWall } from '../road/curve-wall.js';
import { drawCutIn } from '../road/cut-in.js';
import { drawFollowLine } from '../road/follow-line.js';
import { drawLaneLine } from '../road/lane-line.js';
import { drawLeadBox } from '../road/lead-box.js';
import { compactTextEnds, leadHole } from '../road/lead-geometry.js';
import { drawPath } from '../road/path.js';
import { followTint } from '../road/path-tint.js';
import { drawPhaseOnRoad } from '../road/phase-label.js';
import { drawRadarTarget } from '../road/radar-target.js';
import { drawRoadEdge } from '../road/road-edge.js';
import { drawSecondLead } from '../road/second-lead.js';
import { drawStopCone } from '../road/stop-cone.js';
import { drawDriftGauge, drawTireTrajectory } from '../road/tire-trajectory.js';

const list = (value, count) => (Array.isArray(value) ? value : Array.from({ length: count }, () => []));

const LEAVE = { hold: 1, fade: 0.35 }; // 차선을 다 옮긴 뒤에도 잠깐 이어 둔다(초)

/** 도로 컴포넌트가 함께 쓰는 한 프레임의 장면 */
export function createRoadScene(ui, { projection, view, scale, areas }) {
  const { frame, big } = ui;
  return {
    projection, view, scale, areas,
    path: list(frame.path, 0),
    lanes: list(frame.laneLines, 4),
    edges: list(frame.roadEdges, 2),
    laneMode: isDriving(frame) && !!frame.activeLaneLine,
    pathPhase: phase(ui, 'path', isDriving(frame)),
    tint: followTint(ui),
    leaving: lingering(ui, 'leaving', isLeavingLane(frame), LEAVE.hold, LEAVE.fade), // 스스로 차선을 옮기는 정도 0~1. 차선에 기대는 표시가 물러나고 길을 따른다
    yielding: !big && layoutNoticeCards(ui).isAbove, // C4 는 좁아서 큰 카드가 뜨면 도로 위 글자가 물러난다. 경로·차선·BSD·앞차는 남는다
    blindspots: ['left', 'right'].map((side) => stay(ui, `blindspot:${side}`, blindspotSeen(ui, side))),
    compact: big ? null : compactTextEnds(ui),
    lead: { drawn: false, y: 0, top: 0, half: 0, size: 0, textBottom: 0, x: 0 },
    cone: null,
    drift: null,
    taken: [],
  };
}

/** 다른 글자가 이미 쓰는 자리. 도로 위 글자는 여기를 피한다 */
function reserveHud(ui, scene) {
  const { frame, big } = ui;
  const { taken, view } = scene;
  if (!big) {
    taken.push({ x: 0, y: 0, w: 150, h: 138 }, { x: view.w - 84, y: 0, w: 84, h: 80 }, ...layoutNoticeCards(ui).rects);
    return;
  }
  const cards = layoutNoticeCards(ui);
  if (cards.rects.length) taken.push({ x: 180, y: 0, w: 1740, h: cards.end });
  if (frame.tbt && (frame.tbt.xDistToTurn > 0 || frame.tbt.mainText)) taken.push({ x: view.x + view.w - 760, y: 690, w: 760, h: 360 });
}

export function drawRoad(ui, scene, layer) {
  const { ctx } = ui;
  const { view, areas } = scene;
  const thin = ui.tokens('road-layer');
  ctx.save();
  ctx.beginPath();
  ctx.rect(view.x, view.y, view.w, view.h);
  ctx.clip();
  const hole = areas.length ? leadHole(ui, scene) : [];
  drawThinned(ui, areas, thin.road, hole, () => {
    layer('road-edge', () => drawRoadEdge(ui, scene));
    layer('lane-line', () => drawLaneLine(ui, scene));
    layer('path', () => drawPath(ui, scene));
    layer('curve-wall', () => drawCurveWall(ui, scene));
    layer('tire-trajectory', () => drawTireTrajectory(ui, scene));
  });
  if (scene.blindspots.some(Boolean)) drawThinned(ui, areas, thin.blindspot, hole, () => layer('blindspot', () => drawBlindspot(ui, scene)));
  if (!scene.yielding) {
    layer('stop-cone', () => drawStopCone(ui, scene));
    if (ui.big) layer('lane-mode', () => drawGuideLight(ui, scene));
    layer('cut-in', () => drawCutIn(ui, scene));
    layer('radar-target', () => drawRadarTarget(ui, scene)); // 앞차 거리를 덮지 않게 먼저 그린다
  }
  layer('lead-box', () => drawLeadBox(ui, scene));
  if (scene.yielding) { ctx.restore(); return; }
  layer('phase-label', () => drawPhaseOnRoad(ui, scene));
  reserveHud(ui, scene);
  layer('follow-line', () => drawFollowLine(ui, scene));
  layer('second-lead', () => drawSecondLead(ui, scene));
  layer('tire-trajectory', () => drawDriftGauge(ui, scene));
  ctx.restore();
}
