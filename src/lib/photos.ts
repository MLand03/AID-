// 좌판 사진: 상인이 올린 사진이 있으면 그것을, 없으면 시연용 그림을 써요.
// 시연용 그림(public/stalls/sample-1~6.svg)은 실제 사진이 올라오기 전까지 쓰는 빈 좌판 일러스트예요.
const SAMPLE_COUNT = 6

/** 좌판 id 로 늘 같은 그림이 나오게 골라요 (무작위처럼 보이지만 새로고침해도 안 바뀌어요) */
export function stallPhoto(stall: { id: string; photoUrl?: string | null }): string {
  if (stall.photoUrl) return stall.photoUrl
  let h = 0
  for (const ch of stall.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return `/stalls/sample-${(h % SAMPLE_COUNT) + 1}.svg`
}
