/* 샘플 장면이 만든 문장의 번역. 자동 방향지시등 문구처럼 기기가 한국어로만 내보내는 것은 바꾸지 않는다. */
const WORDS = {
  en: {
    '사각지대에 차량이 감지되었습니다': 'Vehicle Detected in Blindspot',
    '차선 변경이 일시 보류됩니다': 'Lane change paused',
    '핸들을 즉시 잡으세요': 'Take Steering Immediately',
    '조향 제어 한계를 초과했습니다': 'Steering control limit exceeded',
    '타이어 공기압 및 기기 온도를 확인하세요': 'Check tire pressure & device temp',
    '테헤란로': 'Teheran-ro',
    '삼성역 우회전': 'Samseong Stn',
  },
  zh: {
    '사각지대에 차량이 감지되었습니다': '盲区检测到车辆',
    '차선 변경이 일시 보류됩니다': '变道已暂停',
    '핸들을 즉시 잡으세요': '请立即接管方向盘',
    '조향 제어 한계를 초과했습니다': '超出转向控制限制',
    '타이어 공기압 및 기기 온도를 확인하세요': '请检查胎压及设备温度',
    '테헤란로': '德黑兰路',
    '삼성역 우회전': '三成站右转',
  },
};

export function translateFrame(frame, locale) {
  const words = WORDS[locale];
  if (!words) return frame;
  const translate = (part, keys) => part && {
    ...part,
    ...Object.fromEntries(keys.map((key) => [key, words[part[key]] ?? part[key]])),
  };
  return {
    ...frame,
    alert: translate(frame.alert, ['text1', 'text2']),
    tbt: translate(frame.tbt, ['roadName', 'mainText']),
  };
}
