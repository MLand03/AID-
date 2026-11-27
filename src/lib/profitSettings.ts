import { CATEGORIES, defaultSettings, type ProfitSettings } from './profit'

// 팝업 운영자가 정한 '내 조건'(기간, 업종, 객단가, 원가율, 기타비용)을 이 기기에 기억해요.
const KEY = 'jwapangi.profit'

export function loadProfitSettings(): ProfitSettings {
  const base = defaultSettings()
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<ProfitSettings> | null
    if (!saved) return base
    const merged = { ...base, ...saved }
    // 지난 날짜로 저장돼 있으면 오늘부터 같은 길이로 옮겨요
    if (merged.start < base.start) return { ...merged, start: base.start, end: base.end }
    if (!(merged.category in CATEGORIES)) merged.category = base.category
    return merged
  } catch {
    return base
  }
}

export function saveProfitSettings(s: ProfitSettings) {
  localStorage.setItem(KEY, JSON.stringify(s))
}
