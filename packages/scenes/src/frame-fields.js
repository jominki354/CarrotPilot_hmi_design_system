/** 프레임에 둘 수 있는 값. 화면을 그리는 데 쓰는 것만 남기고, 여기 없는 이름은 추출할 때 버린다. */
export const FRAME_FIELDS = [
  // 시각과 주행 상태
  't', 'started', 'ignition', 'engaged', 'state', 'latActive', 'longActive', 'engageable', 'experimentalMode',
  // 속도와 운전 조작
  'speedKph', 'setSpeedKph', 'vEgoMps', 'gear', 'steeringAngleDeg', 'steeringPressed',
  'leftBlinker', 'rightBlinker', 'brakeLights', 'brakeHoldActive', 'softHoldActive',
  'carrotCruise', 'drivingMode', 'gap', 'tFollowM',
  // 사각지대
  'leftBlindspot', 'rightBlindspot', 'blindspot',
  // 차선과 도로 모양
  'activeLaneLine', 'leftLaneLine', 'rightLaneLine', 'laneLineProbs', 'roadEdgeStds',
  'path', 'laneLines', 'roadEdges', 'tireTrajectory',
  // 앞차와 주변 차
  'leadOne', 'leadTwo', 'radarLeads', 'stopObject', 'xState',
  // 신호와 안내
  'trafficState', 'trafficStateCarrot', 'longTrafficState', 'signalDetectionPaused', 'signalAssist',
  'alert', 'override', 'curveSpeedKph', 'curveIsRamp', 'junctionBadge', 'navi', 'vehicleNaviAvailable',
  'routeActive', 'activeCarrot', 'gpsHasFix', 'speedLimit', 'tbt', 'laneInfo', 'indicator',
  // 조향 계산값
  'torque', 'curvature', 'desiredCurvature', 'lateralState', 'roll', 'disengageProbs', 'borderInfo',
  // 운전자·카메라·기기 상태
  'dm', 'calib', 'device', 'tpms', 'recording', 'egpu', 'egpuState', 'shareData', 'vision',
  // 밖의 밝기: 광각 카메라 노출값(%)과 영상 위쪽 평균 밝기(0~1)
  'light',
  // 표시 설정
  'showDeviceState', 'showDateTime', 'showTpms', 'showRadarInfo',
];

/**
 * 장면만 넣을 수 있는 값. 기록에는 없고 기기가 셈하는 것이다.
 *   laneShow[4] · edgeShow[2]          선마다 지금 보일 정도 0~1
 *   curve { travelled, lateral[80] }   달린 거리(m)와 앞으로 1 m 칸마다의 쏠림(m/s², 오른쪽 커브가 양수)
 *   cutIn { side, distance }           들어오는 쪽(-1 왼쪽, 1 오른쪽)과 내 길에 들어올 자리까지의 거리(m)
 *   laneChanging                       차선을 옮기고 있음. 기다리는 중이면 거짓
 *   slowdownKph                        당근이 2.5초 안에 줄이려는 속도(km/h). 당근이 속도를 맡지 않으면 없음
 */
export const SCENE_FIELDS = [...FRAME_FIELDS, 'laneShow', 'edgeShow', 'curve', 'cutIn', 'laneChanging', 'slowdownKph'];

export const VEHICLE_FIELDS = ['deviceType', 'roadSensor', 'maxLateralAccel', 'openpilotLongitudinalControl'];
export const PARAM_FIELDS = ['ShowDebugUI', 'IsMetric'];
