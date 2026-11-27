
import { useNotice } from '../lib/useNotice'
import { SOON } from '../lib/rules'
import { UserIcon } from '../components/Icons'
import { useState } from 'react'
import { BottomSheet, Field, Segmented } from '../components/ui'
import { InsightReportSheet } from '../components/InsightReportSheet'
import { friendlyError, updateProfile } from '../lib/db'
import { inputClass, primaryButton } from '../lib/styles'
import { CATEGORIES, type ProfitSettings } from '../lib/profit'
import type { ProfileStats, Role, Session } from '../types'

// 프로필 수정: 이름·전화번호는 본인만 보고 고칠 수 있어요 (DB의 RLS 규칙)
function ProfileSheet({
  userId,
  email,
  profile,
  onClose,
  onSaved,
}: {
  userId: string
  email: string
  profile: ProfileStats | null
  onClose: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState(profile?.name ?? '')
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save() {
    setError('')
    if (!name.trim()) return setError('이름을 입력해 주세요')
    const p = phone.replace(/[^0-9-]/g, '')
    if (p && !/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(p)) return setError('전화번호를 다시 확인해 주세요')
    setBusy(true)
    try {
      await updateProfile(userId, { name: name.trim(), phone: p || null })
      onSaved()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <BottomSheet title="프로필 수정" onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        <Field label="이메일 (로그인 아이디)">
          <input value={email} disabled className={`${inputClass} opacity-60`} />
        </Field>
        <Field label="이름">
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={inputClass} />
        </Field>
        <Field label="전화번호 (선택)" hint="예약이 확정되면 상인과 연락할 때 써요. 본인만 볼 수 있어요.">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="010-0000-0000" className={inputClass} />
        </Field>
        {error && <p className="text-center text-[13px] text-brand">{error}</p>}
        <button type="button" disabled={busy} onClick={save} className={primaryButton}>
          {busy ? '저장하는 중…' : '저장하기'}
        </button>
      </div>
    </BottomSheet>
  )
}

// MY 탭. 위쪽에서 팝업 호스트 / 시장 상인 역할을 바꾸면 숫자와 메뉴가 그 역할에 맞게 바뀌어요.

const REPORT_MENU = '장사 분석 리포트'
const MENUS: Record<Role, string[]> = {
  host: [REPORT_MENU, '결제수단 관리', '보증금·환불 내역', '계약서 보관함', '사업자 정보', '내가 쓴 리뷰'],
  merchant: ['정산 계좌 관리', '대여 수입 내역', '계약서 보관함', '상인회 인증', '받은 리뷰'],
}
const COMMON = ['알림 설정', '상인회·시장 제휴 문의', '고객센터', '약관 및 개인정보 처리방침']

function Chevron() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}

function MenuGroup({ items, onPick }: { items: string[]; onPick: (t: string) => void }) {
  return (
    <ul className="overflow-hidden rounded-[18px] border border-line bg-white">
      {items.map((t, i) => (
        <li key={t} className={i > 0 ? 'border-t border-line' : ''}>
          <button
            type="button"
            onClick={() => onPick(t)}
            className="flex h-[48px] w-full items-center justify-between px-4 text-left text-[15.5px] text-ink"
          >
            {t}
            <span className="text-sub">
              <Chevron />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function MyScreen({
  session,
  profile,
  role,
  onRoleChange,
  likedCount,
  stallCount,
  onLogout,
  onProfileChanged,
  product,
  onEditProduct,
}: {
  session: Session
  profile: ProfileStats | null
  role: Role
  onRoleChange: (r: Role) => void
  likedCount: number
  stallCount: number
  onLogout: () => void
  onProfileChanged: () => void
  product: ProfitSettings // 내 상품 정보 (회원가입 때 입력)
  onEditProduct: () => void
}) {
  const [notice, showNotice] = useNotice()
  const [editing, setEditing] = useState(false)
  const guest = session.type === 'guest'
  const name = guest ? '게스트' : (profile?.name ?? '이름 없음')
  const roleName = role === 'host' ? '팝업 호스트' : '시장 상인'
  const sub = guest
    ? '둘러보는 중 · 로그인하면 예약할 수 있어요'
    : `${roleName} · ${profile?.businessVerified ? '사업자 인증 완료' : '사업자 인증 전'}`

  const stats =
    role === 'host'
      ? [
          { n: likedCount, label: '찜한 좌판' },
          { n: profile?.usedPopups ?? 0, label: '이용한 팝업' },
          { n: profile?.reviews ?? 0, label: '받은 리뷰' },
        ]
      : [
          { n: stallCount, label: '내 좌판' },
          { n: profile?.lentCount ?? 0, label: '빌려준 횟수' },
          { n: profile?.reviews ?? 0, label: '받은 리뷰' },
        ]

  const [reportOpen, setReportOpen] = useState(false)
  const pick = (t: string) => (t === REPORT_MENU ? setReportOpen(true) : showNotice(`${t}: ${SOON}`))

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="shrink-0 border-b border-line bg-white px-4 pt-6 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="flex size-[60px] shrink-0 items-center justify-center rounded-full bg-field text-sub">
            <UserIcon size={28} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[20px] font-bold text-ink">{name}</p>
            <p className="mt-0.5 text-[13px] text-sub">{sub}</p>
          </div>
          <button
            type="button"
            onClick={() => (guest ? onLogout() : setEditing(true))}
            className="h-[36px] shrink-0 rounded-[10px] border border-line-strong bg-white px-3.5 text-[13.5px] text-ink"
          >
            {guest ? '로그인' : '프로필 수정'}
          </button>
        </div>

        <Segmented
          className="mt-4"
          value={role}
          onChange={onRoleChange}
          items={[
            { id: 'host', label: '팝업 호스트' },
            { id: 'merchant', label: '시장 상인' },
          ]}
        />

        <ul className="mt-5 grid grid-cols-3 text-center">
          {stats.map((s) => (
            <li key={s.label}>
              <p className="text-[19px] font-extrabold text-ink">{s.n}</p>
              <p className="mt-0.5 text-[13px] text-sub">{s.label}</p>
            </li>
          ))}
        </ul>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto bg-canvas px-4 pt-3 pb-6">
        {/* 내 상품 정보: 회원가입 때 입력한 내용. 여기서 고치면 좌판 추천과 예약 요청에 바로 반영돼요 */}
        <section className="mb-3 rounded-[18px] border border-line bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-ink">내 상품 정보</h2>
            <button
              type="button"
              onClick={onEditProduct}
              className="h-[32px] rounded-[10px] border border-line-strong px-3 text-[13px] text-ink"
            >
              수정
            </button>
          </div>
          {product.brandName ? (
            <dl className="mt-2.5 grid grid-cols-[72px_1fr] gap-y-1.5 text-[13.5px]">
              <dt className="text-sub">브랜드</dt>
              <dd className="font-bold text-ink">{product.brandName}</dd>
              <dt className="text-sub">판매 상품</dt>
              <dd className="text-body">{product.summary || '-'}</dd>
              <dt className="text-sub">업종·가격</dt>
              <dd className="text-body">
                {CATEGORIES[product.category].label} · {product.price.toLocaleString()}원 · 원가율 {Math.round(product.costRate * 100)}%
              </dd>
            </dl>
          ) : (
            <p className="mt-2 text-[13px] text-sub">
              팔 상품과 가격을 입력하면 돈이 되는 좌판부터 추천해 드려요.
            </p>
          )}
        </section>
        <div className="flex flex-col gap-3">
          <MenuGroup items={MENUS[role]} onPick={pick} />
          <MenuGroup items={COMMON} onPick={pick} />
        </div>
        <div className="mt-6 text-center">
          <button type="button" onClick={onLogout} className="text-[14px] text-sub underline underline-offset-4">
            {guest ? '게스트 나가기' : '로그아웃'}
          </button>
        </div>
      </main>
      {editing && session.type === 'member' && (
        <ProfileSheet
          userId={session.userId}
          email={session.email}
          profile={profile}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            showNotice('프로필을 저장했어요')
            onProfileChanged()
          }}
        />
      )}
      {reportOpen && <InsightReportSheet onClose={() => setReportOpen(false)} />}
      {notice}
    </div>
  )
}
