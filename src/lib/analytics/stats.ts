// 통계 도우미: 외부 라이브러리 없이 동작하도록 직접 구현
import { AGE_BUCKETS, type AgeDist } from './types';

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
export const mean = (a: number[]) => (a.length ? sum(a) / a.length : 0);

export function wmean(v: number[], w: number[]): number {
  let s = 0, sw = 0;
  for (let i = 0; i < v.length; i++) { s += v[i] * w[i]; sw += w[i]; }
  return sw > 0 ? s / sw : 0;
}

export function wvar(v: number[], w: number[]): number {
  const m = wmean(v, w);
  let s = 0, sw = 0;
  for (let i = 0; i < v.length; i++) { s += w[i] * (v[i] - m) ** 2; sw += w[i]; }
  return sw > 0 ? s / sw : 0;
}

export function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export const median = (a: number[]) => quantile([...a].sort((x, y) => x - y), 0.5);

export function wmedian(v: number[], w: number[]): number {
  const idx = v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
  const total = sum(w);
  let acc = 0;
  for (const i of idx) { acc += w[i]; if (acc >= total / 2) return v[i]; }
  return v[idx[idx.length - 1]] ?? NaN;
}

/** 중앙값 절대편차 기반 로버스트 z */
export function robustZ(a: number[]): number[] {
  const m = median(a);
  const mad = median(a.map((v) => Math.abs(v - m)));
  const s = 1.4826 * mad || 1e-9;
  return a.map((v) => (v - m) / s);
}

export function normalizeDist(d: Partial<AgeDist>): AgeDist {
  const out = {} as AgeDist;
  let t = 0;
  for (const k of AGE_BUCKETS) t += Math.max(0, d[k] ?? 0);
  for (const k of AGE_BUCKETS) out[k] = t > 0 ? Math.max(0, d[k] ?? 0) / t : 1 / AGE_BUCKETS.length;
  return out;
}

export function mixDist(parts: Array<[AgeDist, number]>): AgeDist {
  const out = {} as AgeDist;
  for (const k of AGE_BUCKETS) out[k] = 0;
  for (const [d, w] of parts) for (const k of AGE_BUCKETS) out[k] += w * d[k];
  return normalizeDist(out);
}

/** Jensen-Shannon 발산(밑 2) → 0(같음)~1(완전히 다름) */
export function jsd(p: AgeDist, q: AgeDist): number {
  let s = 0;
  for (const k of AGE_BUCKETS) {
    const m = (p[k] + q[k]) / 2;
    if (p[k] > 0) s += 0.5 * p[k] * Math.log2(p[k] / m);
    if (q[k] > 0) s += 0.5 * q[k] * Math.log2(q[k] / m);
  }
  return clamp(s, 0, 1);
}

export function topBucket(d: AgeDist): (typeof AGE_BUCKETS)[number] {
  return AGE_BUCKETS.reduce((a, b) => (d[b] > d[a] ? b : a));
}

// 표준정규 분포
export function normCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

export function normQuantile(p: number): number {
  // Acklam 근사
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** 재현 가능한 난수(같은 입력이면 같은 결과) */
export function rng(seed: number) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const randn = () => { let u = 0; while (u === 0) u = next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next()); };
  return { next, randn };
}

export function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** 작은 연립방정식 풀이(가우스 소거, 부분 피벗) */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const piv = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / piv;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}

export function dateDow(date: string): number {
  const d = new Date(date + 'T00:00:00Z').getUTCDay(); // 0=일
  return (d + 6) % 7; // 0=월
}

export function dateMonth(date: string): number {
  return Number(date.slice(5, 7)) - 1;
}

export function daysBetween(a: string, b: string): number {
  return (Date.parse(b) - Date.parse(a)) / 86400000;
}
