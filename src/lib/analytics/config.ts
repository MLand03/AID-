// 분석 엔진 상수. 데이터가 쌓이면 값을 다시 맞춘다(docs/장사분석-수식.md 참고).
import type { StallPosition, Weather } from './types';

export const CONFIG = {
  refOpenMinutes: 480, // 기준 영업시간 8시간
  hoursElasticity: 0.8, // 영업시간 2배 → 매출 2^0.8 배
  minLatentShare: 0.35, // 품절 보정 상한(관측 매출의 1/0.35 배까지만)
  passersbyBlend: 0.7, // 직접 센 유동인구가 있을 때 그 값의 비중
  positionCapture: { entrance: 0.5, main: 0.35, corner: 0.3, side: 0.2, inner: 0.12 } as Record<StallPosition, number>,
  weatherFootfall: { clear: 1, cloudy: 0.97, rain: 0.78, snow: 0.7, heat: 0.88, cold: 0.9 } as Record<Weather, number>,
  intraReportCorrelation: 0.3, // 같은 예약 안 날짜끼리 상관(유효 표본 수 계산)
  verificationWeight: { none: 1, receipt: 1.3, pos: 1.6 },
  recencyHalfLifeDays: 365,
  robustZCut: 3.5, // 하루 매출 이상치 기준(MAD z)
  outlierDayWeight: 0.3,
  ridgeTheta: 1.0,
  minVarComponent: 1e-4,
  minMatchVar: 0.0025, // 궁합(γ) 분산 하한: 적합도 점수만으로 궁합을 완벽히 설명할 수 없다는 가정(sd 0.05)
  maxIter: 300,
  tol: 1e-6,
  calibrationFolds: 4, // 분산 보정용 교차검증 묶음 수(0이면 끔)
  similarityBandwidth: 1.0,
  fitWeights: { age: 0.35, trend: 0.25, competition: 0.15, season: 0.1, tourist: 0.15 },
  trendSigma: 0.25,
  competitionDecay: 0.3,
  dirichletPrior: 20, // 시장 손님 연령 분포 추정 시 사전 표본 크기
  peerShrinkN0: 5, // 동일 업종 비교 백분위 축소 강도
  mcDraws: 4000,
  riskAversion: 0.5, // 추천 점수 = 기대값 - λ·표준편차
  minProbBetter: 0.6, // 이 확률 이상일 때만 "옮기면 좋아요" 추천
  minEvidence: 3, // 비교 시장의 유효 보고서 수가 이보다 적으면 "참고용"
  kAnonymity: 5, // 다른 사장님 통계는 5명 이상일 때만 공개
  interval: 0.8, // 화면에 보여 줄 예상 범위(80%)
} as const;

export type Config = typeof CONFIG;
