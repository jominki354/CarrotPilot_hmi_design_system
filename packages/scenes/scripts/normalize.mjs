/*
 * 추출한 주행 기록(carrot.replay.v1)의 원시 프레임을 화면이 읽는 프레임으로 바꾼다.
 * 결과에는 src/frame-fields.js 에 적힌 값만 들어간다. 추출할 때만 쓰며 브라우저는 읽지 않는다.
 */
import { PARAM_FIELDS, VEHICLE_FIELDS } from '../src/frame-fields.js';

/** 이보다 먼 도로 점은 화면에 쓰지 않는다. 끝 모양이 달라지지 않게 바로 다음 점 하나까지는 남긴다. */
const FAR_LIMIT_M = 100;

const DM_STATES = ['tracking', 'warning', 'wheel', 'waiting', 'searching', 'none'];
const DM_ALIASES = {
  hands: 'wheel', face: 'tracking', alert: 'warning', check: 'waiting', limit: 'warning', ok: 'tracking',
};
const DRIVING_MODES = {
  1: 'eco', 2: 'safe', 3: 'norm', 4: 'high', eco: 'eco', safe: 'safe', norm: 'norm', normal: 'norm', high: 'high',
};
const GEARS = {
  drive: 'D', reverse: 'R', park: 'P', neutral: 'N', brake: 'B', low: 'L', sport: 'S', manual: 'M',
};

const isObject = (value) => Boolean(value) && typeof value === 'object';
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const toBool = (value) => value === true || value === 1 || value === 'true' || value === '1';
const toText = (value) => String(value || '');

/** 숫자로 읽히면 숫자, 아니면 fallback */
function toNumber(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}
const toInt = (value, fallback = 0) => Math.round(toNumber(value, fallback));

function normalizeGear(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return 'D';
  return GEARS[text.toLowerCase()] ?? text.toUpperCase().slice(0, 3);
}

function normalizeState(raw, started) {
  if (!started) return 'disengaged';
  const state = typeof raw.state === 'string' ? raw.state.trim().toLowerCase() : '';
  if (['engaged', 'override', 'disengaged'].includes(state)) return state;
  const engaged = raw.engaged === undefined ? true : toBool(raw.engaged);
  if (!engaged) return 'disengaged';
  return toBool(raw.steeringPressed) ? 'override' : 'engaged';
}

function normalizeAlert(raw) {
  if (!isObject(raw)) return null;
  const text1 = toText(raw.text1).trim();
  const text2 = toText(raw.text2).trim();
  const size = clamp(toInt(raw.size, 1), 0, 3);
  if (size === 0 || !(text1 || text2)) return null;
  return {
    text1: text1 || text2,
    text2: text1 ? text2 : '',
    size,
    status: clamp(toInt(raw.status), 0, 2),
    visual: toInt(raw.visual),
    type: toText(raw.type),
  };
}

function normalizeOverride(raw) {
  const source = isObject(raw) ? raw : {};
  return {
    active: toBool(source.active),
    speedKph: toNumber(source.speedKph, null),
    label: toText(source.label),
    colorMode: toInt(source.colorMode),
  };
}

/** 근거도 개입도 없는 값(0·0·false)은 표시하지 않으므로 null 로 둔다. */
function normalizeSignalAssist(raw) {
  if (!isObject(raw)) return null;
  const assist = {
    color: clamp(toInt(raw.color), 0, 3),
    action: clamp(toInt(raw.action), 0, 3),
    stale: toBool(raw.stale),
  };
  return assist.color || assist.action || assist.stale ? assist : null;
}

function normalizeBlindspot(raw) {
  const side = (key, flag) => {
    const source = isObject(raw.blindspot?.[key]) ? raw.blindspot[key] : {};
    const vision = toBool(source.vision);
    const oem = toBool(source.oem) || (!vision && toBool(flag));
    return { oem, vision };
  };
  return { left: side('left', raw.leftBlindspot), right: side('right', raw.rightBlindspot) };
}

function normalizeDriverMonitor(raw) {
  const name = toText((isObject(raw) ? raw.state : raw) || 'none').trim().toLowerCase();
  const state = DM_ALIASES[name] ?? name;
  return { state: DM_STATES.includes(state) ? state : 'none' };
}

function normalizeNavi(raw) {
  if (typeof raw === 'string') return raw.trim() || null;
  if (!isObject(raw)) return null;
  return toText(raw.label || raw.type || (raw.externalActive && 'NAVI') || (raw.vehicleAvailable && 'vNAVI')) || null;
}

function normalizeActiveCarrot(raw) {
  if (typeof raw === 'number') return raw;
  if (!isObject(raw)) return 0;
  if (raw.apn) return 2;
  return raw.apm ? 1 : 0;
}

/** 회전이나 목적지 정보가 없는 자리표시 값은 null 이 된다. 실제 도로 이름은 옮기지 않는다. */
function normalizeTurnGuide(raw) {
  if (!isObject(raw)) return null;
  const guide = {
    xTurnInfo: toInt(raw.xTurnInfo),
    xDistToTurn: toNumber(raw.xDistToTurn, 0),
    nGoPosDist: toNumber(raw.nGoPosDist, 0),
    nGoPosTime: toNumber(raw.nGoPosTime, 0),
    atcType: toText(raw.atcType),
    sdiDescr: '',
    roadName: '',
    mainText: '',
  };
  const hasGoal = guide.nGoPosDist > 0 && guide.nGoPosTime > 0;
  return guide.xTurnInfo > 0 || hasGoal || toText(raw.mainText) ? guide : null;
}

function normalizeLaneInfo(raw) {
  if (!isObject(raw)) return null;
  const count = clamp(toInt(raw.count), 1, 16);
  const list = (values) => (Array.isArray(values) ? values.map((value) => toInt(value)) : []);
  const info = {
    count,
    turnInfo: list(raw.turnInfo),
    available: list(raw.available),
    etcInfo: list(raw.etcInfo),
  };
  const fits = [info.turnInfo, info.available, info.etcInfo].every((values) => values.length <= count);
  return fits ? info : null;
}

function normalizeLead(raw) {
  if (!isObject(raw)) return null;
  return {
    dRel: toNumber(raw.dRel, null),
    yRel: toNumber(raw.yRel, 0),
    vRel: toNumber(raw.vRel, null),
    vLead: toNumber(raw.vLeadK, toNumber(raw.vLead, null)),
    vLat: toNumber(raw.vLat, 0),
    radar: toBool(raw.radar),
    radarTrackId: toInt(raw.radarTrackId, toBool(raw.radar) ? 0 : -1), // 0 은 차에 달린 레이더, 음수는 카메라
    modelProb: toNumber(raw.modelProb, 0),
    status: raw.status === undefined ? true : toBool(raw.status),
  };
}

function normalizeRadarLeads(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeLead)
    .filter((lead) => lead && lead.dRel !== null)
    .map(({ vRel, radarTrackId, ...lead }) => lead);
}

/** 멈춘 물체: 값이 바로 오거나, 기기와 같은 조건이 모두 맞으면 3 m 앞에 둔다. */
function normalizeStopObject(raw, started) {
  if (isObject(raw.stopObject) && raw.stopObject.visible !== false) {
    return { visible: true, dRel: toNumber(raw.stopObject.dRel, 3) };
  }
  if (raw.stopObject === true || raw.stopCone === true) return { visible: true, dRel: 3 };
  const controlling = started && toBool(raw.carControlEnabled) && toBool(raw.carControlLongActive);
  const detected = toBool(raw.stopObjectActive) && toBool(raw.signalStopObject);
  const carReady = (raw.canValid === undefined || toBool(raw.canValid)) && !toBool(raw.canTimeout);
  const pedalPressed = toBool(raw.gasPressed) || toBool(raw.brakePressed);
  const hasLead = toBool(raw.leadOne?.status) || toBool(raw.leadTwo?.status);
  const visible = controlling && detected && carReady && !pedalPressed && !hasLead;
  return visible ? { visible: true, dRel: 3 } : null;
}

function normalizeTirePressure(raw) {
  if (!isObject(raw)) return null;
  const [fl, fr, rl, rr] = Array.isArray(raw) ? raw : [raw.fl, raw.fr, raw.rl, raw.rr];
  const tires = { fl: toNumber(fl, null), fr: toNumber(fr, null), rl: toNumber(rl, null), rr: toNumber(rr, null) };
  return Object.values(tires).every((value) => value !== null) ? tires : null;
}

function normalizeIndicator(raw) {
  if (!isObject(raw)) return null;
  const text1 = toText(raw.text1 || raw.line1);
  return text1 ? { text1, text2: toText(raw.text2 || raw.line2), status: raw.status ?? 0 } : null;
}

function normalizeComputeUnit(raw) {
  if (typeof raw === 'string') return { egpu: raw.trim() || null, egpuState: '' };
  if (!isObject(raw)) return { egpu: null, egpuState: '' };
  return { egpu: String(raw.label || raw.text || raw.status || 'eGPU'), egpuState: toText(raw.state || raw.status) };
}

function normalizeVision(raw) {
  if (typeof raw === 'string') return { state: raw, label: '' };
  if (!isObject(raw)) return null;
  return { state: toText(raw.state || 'waiting'), label: toText(raw.label) };
}

function normalizeDevice(raw) {
  if (!isObject(raw)) return null;
  return {
    cpuTempC: toNumber(raw.cpuTempC, null),
    memoryPct: toNumber(raw.memoryPct, null),
    freeSpacePct: toNumber(raw.freeSpacePct, null),
    voltage: toNumber(raw.voltage, null),
  };
}

function normalizeCalibration(raw) {
  if (!isObject(raw)) return null;
  const { rpy, height, status, wideFromDeviceEuler } = raw;
  return { rpy, height, status, wideFromDeviceEuler };
}

/** 먼 점을 자른다. */
export function trimLine(line) {
  const end = line.findIndex((point) => point[0] > FAR_LIMIT_M);
  return end < 0 ? line : line.slice(0, end + 1);
}

function normalizeLines(raw, count) {
  return Array.from({ length: count }, (_, k) => (Array.isArray(raw?.[k]) ? trimLine(raw[k]) : []));
}

function showDeviceState(raw) {
  const value = toNumber(raw.showDeviceState, null);
  if (value !== null) return clamp(Math.round(value), 0, 2);
  const device = normalizeDevice(raw.device);
  return device && (device.cpuTempC !== null || device.memoryPct !== null) ? 1 : 0;
}

export function normalizeFrame(raw, index, fps) {
  const started = raw.started === undefined ? true : toBool(raw.started);
  const state = normalizeState(raw, started);
  const engaged = started && state === 'engaged';
  const radarLeads = normalizeRadarLeads(raw.radarLeads);
  const followDistance = toNumber(raw.desiredDistance, toNumber(raw.tFollowM, null));
  const steerRatio = toNumber(raw.borderInfo?.steerRatio, null);

  return {
    t: toNumber(raw.t, (index + 1) / fps),
    started,
    ignition: raw.ignition === undefined ? started : toBool(raw.ignition),
    engaged,
    state,
    latActive: raw.latActive === undefined ? engaged : toBool(raw.latActive),
    longActive: raw.longActive === undefined ? engaged : toBool(raw.longActive),
    engageable: toBool(raw.engageable),
    experimentalMode: toBool(raw.experimentalMode),

    speedKph: toNumber(raw.speedKph, 0),
    setSpeedKph: toNumber(raw.setSpeedKph, null),
    vEgoMps: toNumber(raw.vEgo, toNumber(raw.speedKph, 0) / 3.6),
    gear: normalizeGear(raw.gear),
    steeringAngleDeg: toNumber(raw.steeringAngleDeg, 0),
    steeringPressed: toBool(raw.steeringPressed),
    leftBlinker: toBool(raw.leftBlinker),
    rightBlinker: toBool(raw.rightBlinker),
    brakeLights: toBool(raw.brakeLights),
    brakeHoldActive: toBool(raw.brakeHoldActive),
    softHoldActive: toBool(raw.softHoldActive),
    carrotCruise: toBool(raw.carrotCruise),
    drivingMode: DRIVING_MODES[String(raw.drivingMode ?? '').trim().toLowerCase()] ?? 'norm',
    gap: toNumber(raw.gap, null),
    tFollowM: followDistance > 0 ? followDistance : null,

    leftBlindspot: toBool(raw.leftBlindspot),
    rightBlindspot: toBool(raw.rightBlindspot),
    blindspot: normalizeBlindspot(raw),

    activeLaneLine: toBool(raw.activeLaneLine),
    leftLaneLine: toNumber(raw.leftLaneLine, -1),
    rightLaneLine: toNumber(raw.rightLaneLine, -1),
    laneLineProbs: (raw.laneLineProbs ?? []).map((value) => toNumber(value, 1)),
    roadEdgeStds: (raw.roadEdgeStds ?? []).map((value) => toNumber(value, 0.5)),
    path: Array.isArray(raw.path) ? trimLine(raw.path) : [],
    laneLines: normalizeLines(raw.laneLines, 4),
    roadEdges: normalizeLines(raw.roadEdges, 2),
    tireTrajectory: toBool(raw.tireTrajectory),

    leadOne: normalizeLead(raw.leadOne),
    leadTwo: normalizeLead(raw.leadTwo),
    radarLeads,
    stopObject: normalizeStopObject(raw, started),
    xState: toInt(raw.xState),

    trafficState: toInt(raw.trafficState),
    trafficStateCarrot: toInt(raw.trafficStateCarrot),
    longTrafficState: toInt(raw.longTrafficState, toNumber(raw.trafficState, 0)),
    signalDetectionPaused: toBool(raw.signalDetectionPaused),
    signalAssist: normalizeSignalAssist(raw.signalAssist),
    alert: normalizeAlert(raw.alert),
    override: normalizeOverride(raw.override),
    curveSpeedKph: toNumber(raw.curveSpeedKph, null),
    curveIsRamp: toBool(raw.curveIsRamp),
    junctionBadge: toText(raw.junctionBadge),
    navi: normalizeNavi(raw.navi),
    vehicleNaviAvailable: toBool(raw.vehicleNaviAvailable),
    routeActive: toBool(raw.routeActive),
    activeCarrot: normalizeActiveCarrot(raw.activeCarrot),
    gpsHasFix: toBool(raw.gpsHasFix),
    speedLimit: {
      camKph: toNumber(raw.speedLimit?.camKph, 0),
      signType: toNumber(raw.speedLimit?.signType, 0),
      roadKph: toNumber(raw.speedLimit?.roadKph, 0),
    },
    tbt: normalizeTurnGuide(raw.tbt),
    laneInfo: normalizeLaneInfo(raw.laneInfo),
    indicator: normalizeIndicator(raw.indicator),

    torque: toNumber(raw.torque, 0),
    curvature: toNumber(raw.curvature, null),
    desiredCurvature: toNumber(raw.desiredCurvature, null),
    lateralState: toText(raw.lateralState),
    roll: toNumber(raw.roll, 0),
    disengageProbs: isObject(raw.disengageProbs) ? {
      brake: toNumber(raw.disengageProbs.brake, null),
      steerOverride: toNumber(raw.disengageProbs.steerOverride, null),
    } : null,
    borderInfo: { steerRatio },

    dm: normalizeDriverMonitor(raw.dm),
    calib: normalizeCalibration(raw.calib),
    device: normalizeDevice(raw.device),
    tpms: normalizeTirePressure(raw.tpms),
    recording: toBool(raw.recording),
    light: raw.light ?? null,
    ...normalizeComputeUnit(raw.egpu),
    shareData: toBool(raw.shareData),
    vision: normalizeVision(raw.vision),

    showDeviceState: showDeviceState(raw),
    showDateTime: clamp(toInt(raw.showDateTime, 1), 0, 3),
    showTpms: clamp(toInt(raw.showTpms, 1), 0, 3),
    showRadarInfo: clamp(toInt(raw.showRadarInfo, radarLeads.length ? 3 : 0), 0, 3),
  };
}

/** 기록에 함께 저장된 표시 설정을 프레임 기본값으로 쓴다. */
function displayDefaults(params = {}) {
  const names = {
    ShowDeviceState: 'showDeviceState',
    ShowDateTime: 'showDateTime',
    ShowTpms: 'showTpms',
    ShowRadarInfo: 'showRadarInfo',
  };
  const defaults = {};
  for (const [param, field] of Object.entries(names)) {
    const value = toNumber(params[param], null);
    if (value !== null) defaults[field] = Math.round(value);
  }
  if (params.ShareData !== undefined) defaults.shareData = toBool(params.ShareData);
  return defaults;
}

/**
 * 1분 단위로 자른 기록은 첫 몇 프레임에 아직 도착하지 않은 값이 있다.
 * 처음 나타난 값을 앞쪽으로 채워 첫 화면이 튀지 않게 한다.
 */
function fillLeadingFrames(frames, limit = 6) {
  const end = Math.min(frames.length - 1, limit);
  const fill = (isEmpty, copy) => {
    const first = frames.slice(0, end + 1).findIndex((frame) => !isEmpty(frame));
    for (let i = 0; i < first; i++) copy(frames[i], frames[first]);
  };
  const isNone = (value) => value === null || value === undefined;
  const isEmptyList = (value) => !Array.isArray(value) || value.length === 0;
  const hasLines = (value) => Array.isArray(value) && value.some((line) => Array.isArray(line) && line.length > 0);
  const fillKey = (key, isEmpty) => fill((frame) => isEmpty(frame[key]), (to, from) => { to[key] = from[key]; });

  fillKey('calib', isNone);
  fill((frame) => isNone(frame.borderInfo?.steerRatio), (to, from) => {
    to.borderInfo = { ...to.borderInfo, steerRatio: from.borderInfo.steerRatio };
  });
  for (const key of ['path', 'laneLineProbs', 'roadEdgeStds', 'radarLeads']) fillKey(key, isEmptyList);
  for (const key of ['laneLines', 'roadEdges']) fillKey(key, (value) => !hasLines(value));
  for (const key of ['disengageProbs', 'tpms', 'drivingMode', 'desiredDistance']) fillKey(key, isNone);
  for (const key of ['leadOne', 'leadTwo']) fillKey(key, (value) => !value);
  fillKey('gpsHasFix', (value) => value !== true);
  fillKey('speedLimit', (value) => !value || (!Number(value.camKph) && !Number(value.roadKph)));
  for (const key of ['voltage', 'cpuTempC', 'memoryPct', 'freeSpacePct']) {
    fill((frame) => !frame.device?.[key], (to, from) => { to.device = { ...to.device, [key]: from.device[key] }; });
  }
}

const pick = (source, keys) => Object.fromEntries(
  keys.filter((key) => source?.[key] !== undefined).map((key) => [key, source[key]]),
);

/** 추출기 결과 전체 → { fps, duration, vehicle, params, frames } */
export function normalizeReplay(raw) {
  const fps = clamp(toNumber(raw.fps, 20) || 20, 1, 120);
  const defaults = displayDefaults(raw.params);
  const source = raw.frames.map((frame) => ({ ...defaults, ...frame }));
  fillLeadingFrames(source);
  const frames = source.map((frame, index) => normalizeFrame(frame, index, fps));
  for (let i = 1; i < frames.length; i++) {
    if (!(frames[i].t > frames[i - 1].t)) frames[i].t = frames[i - 1].t + 1 / fps;
  }
  const lastTime = frames.at(-1).t;
  return {
    fps,
    duration: Math.max(toNumber(raw.duration_s, 0), lastTime),
    vehicle: pick(raw.vehicle, VEHICLE_FIELDS),
    params: pick(raw.params, PARAM_FIELDS),
    frames,
  };
}
