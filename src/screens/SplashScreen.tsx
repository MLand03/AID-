import { useCallback, useEffect, useRef, useState } from 'react'

// 앱을 켜면 처음 한 번 나오는 로딩 화면이에요.
// 영상(5초): 자판기를 누르면 파란 배출구에서 팝업스토어가 나오고, '좌판기' 이름이 떠요.
// 휴대폰 홈 화면 아이콘은 움직일 수 없어서 '누르기 전' 모습으로 두고, '누른 후' 장면은 이 영상이 보여 줘요.
const VIDEO_BG = '#fea61f' // 영상 배경색과 똑같이 맞춰서 영상 앞뒤에 경계가 안 보이게 해요.
const MAX_WAIT_MS = 7000 // 영상이 안 열리거나 멈춰도 이 시간이 지나면 넘어가요.

export function SplashScreen({ onDone }: { onDone: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [leaving, setLeaving] = useState(false)
  const doneRef = useRef(false)

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    setLeaving(true)
    setTimeout(onDone, 300) // 살짝 사라지는 효과
  }, [onDone])

  useEffect(() => {
    const timer = setTimeout(finish, MAX_WAIT_MS)
    // 자동 재생이 막힌 브라우저에서는 바로 넘어가요.
    videoRef.current?.play().catch(finish)
    return () => clearTimeout(timer)
  }, [finish])

  return (
    <button
      type="button"
      onClick={finish}
      aria-label="로딩 화면 건너뛰기"
      className={`fixed inset-0 z-50 flex items-center justify-center transition-opacity duration-300 ${
        leaving ? 'opacity-0' : 'opacity-100'
      }`}
      style={{ background: VIDEO_BG }}
    >
      <video
        ref={videoRef}
        src="/splash/loading.mp4"
        muted
        playsInline
        autoPlay
        preload="auto"
        onEnded={finish}
        onError={finish}
        className="h-full w-full max-w-[480px] object-cover"
      />
    </button>
  )
}
