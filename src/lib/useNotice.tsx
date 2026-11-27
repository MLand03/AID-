import { useCallback, useRef, useState } from 'react'

/** 화면 아래에 잠깐 떴다 사라지는 안내. 아직 서버가 없는 버튼을 눌렀을 때 써요. */
export function useNotice() {
  const [text, setText] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const show = useCallback((t: string) => {
    setText(t)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setText(''), 2200)
  }, [])
  const node = text ? (
    <div className="pointer-events-none fixed inset-x-0 bottom-[96px] z-40 flex justify-center px-6">
      <p className="rounded-full bg-ink/90 px-4 py-2.5 text-center text-[13.5px] text-white">{text}</p>
    </div>
  ) : null
  return [node, show] as const
}

