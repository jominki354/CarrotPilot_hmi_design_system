/* 화면 문구. 기능 이름(vturn, cam, APN …)은 번역하지 않고 레거시 그대로 쓴다 */
const WORDS = {
  ko: {
    days: ['일', '월', '화', '수', '목', '금', '토'],
    mode: { eco: '연비', safe: '안전', norm: '일반', high: '고속' },
    destination: '도착',
    hours: (h, m) => `${h}시간 ${m}분`,
    minutes: (m) => `${m}분`,
    standby: { c3: '시동 대기 · 차량 시동을 켜면 시작됩니다', c4: '차량 시동을 켜면\n시작됩니다' },
    blocked: { c3: "openpilot can't start · 경고를 확인하세요", c4: "openpilot can't start\n경고를 확인하세요" },
  },
  en: {
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    mode: { eco: 'Eco', safe: 'Safe', norm: 'Norm', high: 'High' },
    destination: 'DEST',
    hours: (h, m) => `${h}h ${m}m`,
    minutes: (m) => `${m}m`,
    standby: { c3: 'Start the car to engage openpilot', c4: 'Start the car to\nuse openpilot' },
    blocked: { c3: "openpilot can't start · check alerts", c4: "openpilot can't start\ncheck alerts" },
  },
  zh: {
    days: ['日', '一', '二', '三', '四', '五', '六'],
    mode: { eco: '节能', safe: '安全', norm: '标准', high: '高速' },
    destination: '到达',
    hours: (h, m) => `${h}时${m}分`,
    minutes: (m) => `${m}分`,
    standby: { c3: '等待启动 · 启动车辆后开始', c4: '启动车辆以使用\nopenpilot' },
    blocked: { c3: 'openpilot 无法启动 · 请检查警报', c4: '无法启动\n请检查警报' },
  },
};
export const locales = Object.keys(WORDS);
export const wordsFor = (locale) => WORDS[locale] || WORDS.ko;

/** 12-23(수) 의 요일만 화면 언어로 바꾼다 */
export function localizeDate(date, words) {
  return String(date || '').replace(/\(([^)]+)\)/, (whole, day) => {
    for (const { days } of Object.values(WORDS)) if (days.includes(day)) return `(${words.days[days.indexOf(day)]})`;
    return whole;
  });
}
