import { ProductForm } from '../components/ProfitSettingsSheet'
import type { ProfitSettings } from '../lib/profit'

// 회원가입 직후 한 번 나오는 화면: 내가 팔 상품과 가격을 입력하면
// 바로 모든 좌판을 강력 추천 → 추천 → 조건부 추천 → 대안 제시 순으로 정렬해서 보여 줘요.
// 입력한 내용은 MY 에서 언제든 고칠 수 있어요.
export function OnboardingScreen({
  name,
  value,
  onSave,
  onSkip,
}: {
  name: string
  value: ProfitSettings
  onSave: (s: ProfitSettings) => void | Promise<void>
  onSkip: () => void
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-white px-6 pt-12 pb-8">
      <p className="text-[14px] font-bold text-brand">가입을 환영해요{name ? `, ${name}님` : ''}!</p>
      <h1 className="mt-1.5 text-[24px] leading-snug font-black text-ink">
        무엇을 팔지 알려 주세요.
        <br />
        돈이 되는 좌판부터 추천해 드릴게요.
      </h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-sub">
        상품과 가격으로 좌판마다 예상 순수익을 계산해요. 여기 적은 브랜드 이름과 상품은 예약할 때 자동으로 들어가고, MY 에서 고칠 수
        있어요.
      </p>
      <div className="mt-6">
        <ProductForm value={value} submitLabel="내게 맞는 좌판 추천 받기" onSave={onSave} />
      </div>
      <button type="button" onClick={onSkip} className="mt-4 text-[13px] text-sub underline underline-offset-4">
        나중에 입력할게요
      </button>
    </div>
  )
}
