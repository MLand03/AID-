// 1단계: 하루 기록을 "조건이 같았다면 얼마 팔았을까"로 바꾼다.
import { CONFIG } from './config';
import { clamp, dateDow, dateMonth, daysBetween, robustZ } from './stats';
import { eventFactor } from './season';
import type { CategoryProfile, MarketEvent, MarketProfile, NormalizedDay, SalesReport, StallProfile, Weather } from './types';

export const COVARIATE_NAMES = ['ln(평수/2)', '입구', '모서리', '옆통로', '안쪽', '수도', '전기', 'ln(1+운영일차)'];

export function stallCovariates(stall: StallProfile, dayIndex: number): number[] {
  const p = stall.position;
  return [
    Math.log(Math.max(0.5, stall.areaPyeong) / 2),
    p === 'entrance' ? 1 : 0,
    p === 'corner' ? 1 : 0,
    p === 'side' ? 1 : 0,
    p === 'inner' ? 1 : 0,
    stall.hasWater ? 1 : 0,
    stall.hasPower ? 1 : 0,
    Math.log(1 + dayIndex),
  ];
}

function weatherDemand(cat: CategoryProfile | undefined, w: Weather | undefined): number {
  if (!w) return 1;
  return (cat?.weatherSensitivity?.[w] ?? 1) * CONFIG.weatherFootfall[w];
}

/**
 * 품절 보정: 문 연 뒤 s분에 다 팔렸다면, 그때까지 들어올 손님 비율 F만큼만 팔린 것.
 * 잠재 수요 R* = R / max(F, minLatentShare)
 * F는 시장 시간대별 방문 비율(hourlyShare)을 영업시간 안에서 적분해 구하고, 없으면 s/T.
 */
export function demandShareUntil(entryStart: number | undefined, openMinutes: number, soldOutAt: number, hourly?: number[]): number {
  if (!hourly || entryStart === undefined) return clamp(soldOutAt / openMinutes, 0, 1);
  const shareBetween = (a: number, b: number) => {
    let s = 0;
    for (let m = a; m < b; m += 5) s += (hourly[Math.floor((m % 1440) / 60)] ?? 0) / 12; // 5분 단위
    return s;
  };
  const total = shareBetween(entryStart, entryStart + openMinutes);
  if (total <= 0) return clamp(soldOutAt / openMinutes, 0, 1);
  return clamp(shareBetween(entryStart, entryStart + soldOutAt) / total, 0, 1);
}

export interface NormalizeContext {
  market: MarketProfile;
  stall: StallProfile;
  category?: CategoryProfile;
  now: string; // 분석 시점(가중치의 최신성 계산)
  events?: MarketEvent[]; // 축제·명절·휴가철
}

export function normalizeReport(report: SalesReport, ctx: NormalizeContext): NormalizedDay[] {
  const { market, stall, category } = ctx;
  const days = [...report.days].sort((a, b) => a.date.localeCompare(b.date));
  const n = days.length;
  if (!n) return [];
  const feePerDay = report.stallFeeTotal / n;

  // 보고서 단위 가중치: 검증 수준 × 최신성 × 입력 충실도 × 날짜 간 상관 보정
  const ageDays = Math.max(0, daysBetween(days[n - 1].date, ctx.now));
  const recency = Math.pow(0.5, ageDays / CONFIG.recencyHalfLifeDays);
  const optionalFilled = days.reduce((s, d) => s + [d.passersby, d.ageCounts, d.openStartMinute, d.weather].filter((v) => v !== undefined).length / 4, 0) / n;
  const completeness = 0.6 + 0.4 * optionalFilled;
  const effN = n / (1 + (n - 1) * CONFIG.intraReportCorrelation); // 유효 표본 수
  const perDayShare = effN / n;
  const baseW = CONFIG.verificationWeight[report.verification] * recency * completeness * perDayShare;

  const rz = robustZ(days.map((d) => Math.log(Math.max(1000, d.revenue))));

  return days.map((d, k) => {
    const flags: string[] = [];
    const dow = dateDow(d.date);
    const month = dateMonth(d.date);
    const T = Math.max(30, d.openMinutes);

    // 품절 보정
    let latent = d.revenue;
    if (d.soldOutAtMinute !== undefined && d.soldOutAtMinute < T) {
      const F = demandShareUntil(d.openStartMinute, T, d.soldOutAtMinute, market.hourlyShare);
      latent = d.revenue / Math.max(F, CONFIG.minLatentShare);
      flags.push('soldout');
    }

    // 노출 인원 E = 시장 방문객 × 요일 × 월 × 날씨 × 자리 포착률 × 영업시간 비율
    const timeShare = Math.min(1, T / 600);
    const evFoot = eventFactor(ctx.events, market.id, undefined, d.date); // 행사 방문객 배수
    const evCat = eventFactor(ctx.events, market.id, report.category, d.date); // + 업종 추가 배수
    const eModel = market.footfallDaily * (market.dowIndex[dow] ?? 1) * (market.monthIndex[month] ?? 1) * evFoot
      * (d.weather ? CONFIG.weatherFootfall[d.weather] : 1) * CONFIG.positionCapture[stall.position] * timeShare;
    const exposure = d.passersby !== undefined && d.passersby > 0
      ? CONFIG.passersbyBlend * d.passersby + (1 - CONFIG.passersbyBlend) * eModel
      : eModel;

    const customers = Math.max(0, d.customers);
    const atv = customers > 0 ? d.revenue / customers : 0;
    const conversion = exposure > 0 ? customers / exposure : 0;

    // 조건 보정 계수: 요일 × 월(시장) × 업종 계절 × 행사(축제·명절·휴가철) × 날씨 × 영업시간
    const season = category?.seasonality[month] ?? 1;
    const hoursFactor = Math.pow(T / CONFIG.refOpenMinutes, CONFIG.hoursElasticity);
    const timeIndex = (market.dowIndex[dow] ?? 1) * (market.monthIndex[month] ?? 1) * season * evCat * weatherDemand(category, d.weather) * hoursFactor;
    const normRevenue = latent / Math.max(0.05, timeIndex);

    const labor = d.laborCost ?? 0;
    const variable = d.cogs + (d.otherCost ?? 0);
    const profit = d.revenue - variable - labor - feePerDay;
    const margin = d.revenue > 0 ? (d.revenue - variable) / d.revenue : 0;

    // 입력 일관성 점검
    if (category && customers > 0 && (atv < category.atvBand[0] * 0.5 || atv > category.atvBand[1] * 2)) flags.push('atv_out_of_band');
    if (variable > d.revenue * 1.5 && d.revenue > 0) flags.push('cost_gt_revenue');
    if (conversion > 0.6) flags.push('conversion_too_high');
    if (customers === 0 && d.revenue > 0) flags.push('no_customers');
    const consistency = Math.exp(-0.5 * flags.filter((f) => f !== 'soldout').length);
    const dayW = Math.abs(rz[k]) > CONFIG.robustZCut ? CONFIG.outlierDayWeight : 1;
    if (dayW < 1) flags.push('outlier_day');
    if (evCat >= 1.1) flags.push('event_day');

    return {
      reportId: report.id, merchantId: report.merchantId, marketId: report.marketId, stallId: report.stallId,
      category: report.category, date: d.date, dow, month, dayIndex: k,
      revenue: d.revenue, latentRevenue: latent, lostSales: latent - d.revenue, customers, atv, exposure, conversion,
      timeIndex, normRevenue, y: Math.log(Math.max(1000, normRevenue)),
      profit, margin, fee: feePerDay, laborCost: labor,
      weight: baseW * consistency * dayW, flags,
      x: stallCovariates(stall, k),
    };
  });
}
