import { useCallback, useEffect, useRef, useState } from 'react'
import { VendingMachine } from '../components/VendingMachine'

// 앱을 켜면 처음 한 번 나오는 로딩 화면이에요. (디자인: 좌판기_공실뽑기.html)
// 1) 회색 공실이 진열된 자판기 + 버튼이 깜빡여요 (누르기 전)
// 2) 공실 하나가 뽑혀 배출구로 색을 되찾은 가게가 튀어나오고 꽃가루가 터져요 (누른 후)
// 3) '좌판기' 이름과 소개 문구가 떠오르고, 홈으로 넘어가요
// 휴대폰 홈 화면 아이콘은 '누르기 전' 그림이라, 아이콘을 누르면 이 화면이 이어서 '누른 후'를 보여 줘요.
const BG = '#A9D8F0'
const PRESS_MS = 900 // 누르기 전 장면
const TEXT_MS = 1500 // 글자 나오는 시점
const DONE_MS = 3200 // 홈으로 넘어가는 시점

export function SplashScreen({ onDone }: { onDone: () => void }) {
  const [stage, setStage] = useState<'before' | 'after' | 'text'>('before')
  const [leaving, setLeaving] = useState(false)
  const doneRef = useRef(false)

  const finish = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    setLeaving(true)
    setTimeout(onDone, 300) // 살짝 사라지는 효과
  }, [onDone])

  useEffect(() => {
    const timers = [
      setTimeout(() => setStage('after'), PRESS_MS),
      setTimeout(() => setStage('text'), TEXT_MS),
      setTimeout(finish, DONE_MS),
    ]
    return () => timers.forEach(clearTimeout)
  }, [finish])

  return (
    <button
      type="button"
      onClick={finish}
      aria-label="로딩 화면 건너뛰기"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity duration-300 ${
        leaving ? 'opacity-0' : 'opacity-100'
      }`}
      style={{ background: BG, color: '#1F2A44' }}
    >
      <div className="mt-[-40px]">
        <VendingMachine
          state={stage === 'before' ? 'before' : 'after'}
          animate={stage !== 'before'}
          pressing={stage === 'before'}
          width={230}
        />
      </div>
      <div className={`mt-10 text-center ${stage === 'text' ? 'vm-rise' : 'invisible'}`}>
        <p className="text-[40px] leading-none font-black tracking-tight">좌판기</p>
        <p className="mt-3 text-[15px] font-medium text-[#33405e]">자판기처럼 쉽게 빌리는 시장 좌판</p>
      </div>
    </button>
  )
}
