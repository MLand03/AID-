import { createClient } from '@supabase/supabase-js'

// Supabase 연결 정보는 .env.local (내 컴퓨터)과 Vercel 환경 변수에 넣어요.
//   VITE_SUPABASE_URL=https://xxxx.supabase.co
//   VITE_SUPABASE_ANON_KEY=eyJ... (Project Settings → API → anon public 키)
// anon 키는 화면에 들어가도 되는 공개 키예요. 데이터 보호는 DB의 RLS 규칙이 맡아요.
// 두 값이 없으면 supabase 는 null 이고, 앱은 시연용 예시 데이터(/api)로 동작해요.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase = url && key ? createClient(url, key) : null

export const isSupabaseReady = supabase !== null
