import { signIn } from './db'

// 자동 로그인: 앱을 열면 로그인 화면 없이 이 기본 계정으로 바로 들어가요 (QR 로 연 폰에서도 바로 시작)
// 로그아웃하면 로그인 화면이 나오고, 거기서 아무것도 입력하지 않고 버튼을 눌러도 이 계정으로 들어가요.
// ⚠ 비밀번호가 앱 코드에 들어 있어서 누구나 이 계정으로 들어올 수 있어요. 개인 정보나 중요한 데이터를 넣지 마세요.
// 계정은 Supabase 대시보드 > Authentication > Users > Add user 에서 같은 이메일·비밀번호로 만들어 둬야 해요.
export const AUTO_EMAIL = 'demo@jwapangi.app'
const AUTO_PASSWORD = 'jwapangi-demo-2026'

export function autoSignIn() {
  return signIn(AUTO_EMAIL, AUTO_PASSWORD)
}
