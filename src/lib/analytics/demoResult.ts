// 자동 생성(scripts/build-demo-result.ts). 시연용 가상 데이터로 계산한 결과
import type { InsightResult, MarketRanking } from './index';

export const DEMO_RESULT = {
 "report": {
  "reportId": "demo-malang",
  "summary": {
   "revenuePerDay": 216528.5714,
   "profitPerDay": 88942.8571,
   "customersPerDay": 30.8571,
   "atv": 7017.1296,
   "margin": 0.6047,
   "conversion": 0.0067,
   "lostSalesPerDay": 6261.2079,
   "breakEvenCustomers": 9.8974
  },
  "fit": {
   "age": 0.8608,
   "trend": 0.0097,
   "competition": 1,
   "season": 1,
   "tourist": 0.55,
   "total": 0.3262
  },
  "percentiles": {
   "revenue": 0.191,
   "conversion": 0.0424,
   "atv": 0.5697,
   "exposure": 0.7641,
   "margin": 0.6693
  },
  "insights": [
   {
    "kind": "strength",
    "code": "age",
    "title": "시장 방문객과 손님층이 잘 맞아요",
    "message": "이 시장을 찾는 연령대와 사장님 상품을 사는 연령대가 많이 겹쳐요.",
    "priority": 1.5
   },
   {
    "kind": "improve",
    "code": "conversion",
    "title": "지나가는 사람 대비 구매가 적어요",
    "message": "좌판 앞을 지나간 사람 중 산 사람 비율이 같은 업종 하위 4% 수준이에요. 시식, 큰 가격표, 대표 상품을 눈높이에 두는 것부터 바꿔 보세요.",
    "impactWonPerDay": 102536.0576,
    "priority": 102536.0576
   },
   {
    "kind": "improve",
    "code": "trend_mismatch",
    "title": "시장 분위기와 상품 성격이 달라요",
    "message": "이 시장은 익숙하고 친근한 상품이 잘 팔리는 편인데, 사장님 상품은 트렌디한 쪽이에요. 맛·가격은 익숙하게, 포장만 새롭게 바꿔 보거나 젊은 방문객이 많은 시장을 함께 살펴보세요.",
    "priority": 16900.2396
   },
   {
    "kind": "improve",
    "code": "schedule",
    "title": "요일마다 차이가 커요",
    "message": "날씨·요일 영향을 빼고 봐도 목요일 성과가 금요일보다 114% 높았어요. 다음 예약은 잘 되는 요일 위주로 잡아 보세요.",
    "priority": 10826.4286
   }
  ],
  "recommendations": [
   {
    "marketId": "gukje",
    "marketName": "국제시장",
    "revenueUpliftMedian": 0.8038,
    "revenueUpliftInterval": [
     0.4111,
     1.2998
    ],
    "profitChangePerDay": 165077.542,
    "profitChangeInterval": [
     74529.4216,
     262892.7998
    ],
    "profitUpliftPct": 0.972,
    "probBetter": 0.9965,
    "score": 127335.7661,
    "exploreScore": 240561.0938,
    "evidence": 241.3279,
    "confidence": "high",
    "recommended": true,
    "drivers": {
     "market": 0.119,
     "match": 0.2371,
     "stall": 0,
     "season": 0.2337
    },
    "message": "국제시장 쪽으로 자리를 옮기면 하루 매출이 +80% (예상 범위 +41% ~ +130%) 달라질 것으로 보여요. 사용료 차이까지 넣으면 하루 이익은 약 +165,000원이고, 지금보다 나을 확률은 100%예요."
   },
   {
    "marketId": "bupyeong",
    "marketName": "부평깡통시장",
    "revenueUpliftMedian": 0.7899,
    "revenueUpliftInterval": [
     0.4036,
     1.3016
    ],
    "profitChangePerDay": 158724.1582,
    "profitChangeInterval": [
     67911.5982,
     258753.8683
    ],
    "profitUpliftPct": 0.9346,
    "probBetter": 0.9955,
    "score": 120771.2042,
    "exploreScore": 234630.0664,
    "evidence": 206.1359,
    "confidence": "high",
    "recommended": true,
    "drivers": {
     "market": 0.0977,
     "match": 0.2916,
     "stall": 0,
     "season": 0.1929
    },
    "message": "부평깡통시장 쪽으로 자리를 옮기면 하루 매출이 +79% (예상 범위 +40% ~ +130%) 달라질 것으로 보여요. 사용료 차이까지 넣으면 하루 이익은 약 +159,000원이고, 지금보다 나을 확률은 100%예요."
   }
  ],
  "explore": [
   {
    "marketId": "masan-eosijang",
    "marketName": "마산어시장",
    "revenueUpliftMedian": -0.2354,
    "revenueUpliftInterval": [
     -0.4333,
     0.028
    ],
    "profitChangePerDay": -37940.1002,
    "profitChangeInterval": [
     -83979.0501,
     14033.2984
    ],
    "profitUpliftPct": -0.2234,
    "probBetter": 0.1523,
    "score": -57303.0507,
    "exploreScore": 785.8008,
    "evidence": 0,
    "confidence": "low",
    "recommended": false,
    "drivers": {
     "market": -0.0388,
     "match": 0.0447,
     "stall": 0,
     "season": -0.2744
    },
    "message": "마산어시장에는 아직 쌓인 장사 기록이 적어서 참고용이에요. 비슷한 시장들로 추정하면 하루 매출 -24% 정도예요."
   }
  ],
  "movers": [
   {
    "destinationMarketId": "gukje",
    "category": "dessert",
    "movers": 5,
    "controls": 26,
    "upliftPct": 0.3,
    "interval": [
     0.1,
     0.55
    ],
    "medianProfitChangePerDay": 59716.6667,
    "method": "did_rtm",
    "message": "같은 업종 사장님 5명이 국제시장에 자리를 옮긴 뒤, 날씨·요일·시기 영향을 빼고 하루 매출이 평균 30% 올랐어요."
   },
   {
    "destinationMarketId": "bupyeong",
    "category": "dessert",
    "movers": 6,
    "controls": 31,
    "upliftPct": 0.4,
    "interval": [
     0.2,
     0.65
    ],
    "medianProfitChangePerDay": 71782.4405,
    "method": "did_rtm",
    "message": "같은 업종 사장님 6명이 부평깡통시장에 자리를 옮긴 뒤, 날씨·요일·시기 영향을 빼고 하루 매출이 평균 40% 올랐어요."
   }
  ],
  "season": {
   "measured": {
    "index": 0.7765,
    "label": "off",
    "months": [
     10
    ],
    "events": [],
    "peakMonths": [
     5,
     8,
     11
    ],
    "offMonths": [
     1,
     10
    ]
   },
   "measuredMessage": "이번 기록은 비수기인 11월에 측정됐어요. 이 시장·업종의 1년 평균보다 손님이 약 22% 적은 시기라, 실력보다 낮게 보였을 수 있어요. 분석은 시기 영향을 빼고 계산했어요.",
   "planned": {
    "index": 1.257,
    "label": "peak",
    "months": [
     11
    ],
    "events": [
     "연말"
    ],
    "peakMonths": [
     5,
     8,
     11
    ],
    "offMonths": [
     1,
     10
    ]
   },
   "plannedStart": "2026-12-19",
   "plannedDays": 7,
   "plannedRevenuePerDay": 350279.4426,
   "plannedProfitPerDay": 169826.9691,
   "plannedChange": 0.6177,
   "plannedMessage": "예약하실 12월 19일부터 7일 기준으로는 하루 매출 약 35만 원 (지금 기록 대비 +62%), 하루 이익 약 17만 원으로 예상돼요. 연말 기간이 겹쳐요."
  },
  "notes": [
   "이번 기록은 비수기인 11월에 측정됐어요. 이 시장·업종의 1년 평균보다 손님이 약 22% 적은 시기라, 실력보다 낮게 보였을 수 있어요. 분석은 시기 영향을 빼고 계산했어요.",
   "예상 수치는 지금까지 쌓인 장사 기록으로 계산한 추정이에요. 실제 결과는 달라질 수 있어요."
  ]
 },
 "ranking": [
  {
   "marketId": "gukje",
   "marketName": "국제시장",
   "fit": {
    "age": 0.9548,
    "trend": 0.551,
    "competition": 0.7408,
    "season": 1,
    "tourist": 0.9,
    "total": 0.7977
   },
   "revenuePerDay": 589134.1365,
   "revenueInterval": [
    385816.5257,
    899596.0714
   ],
   "profitPerDay": 311480.4819,
   "season": {
    "index": 1.5145,
    "label": "peak",
    "months": [
     11
    ],
    "events": [
     "광복로 크리스마스트리축제",
     "연말"
    ],
    "peakMonths": [
     6,
     7,
     11
    ],
    "offMonths": [
     0,
     1
    ]
   },
   "evidence": 241.3279,
   "reasons": [
    "▲ 계절 100점",
    "▲ 손님 연령 95점",
    "▼ 트렌드 55점",
    "📅 광복로 크리스마스트리축제, 연말 기간"
   ]
  },
  {
   "marketId": "bupyeong",
   "marketName": "부평깡통시장",
   "fit": {
    "age": 0.9796,
    "trend": 0.9885,
    "competition": 0.5488,
    "season": 1,
    "tourist": 0.85,
    "total": 0.8829
   },
   "revenuePerDay": 584607.9017,
   "revenueInterval": [
    382765.5533,
    892887.0317
   ],
   "profitPerDay": 305764.741,
   "season": {
    "index": 1.4529,
    "label": "peak",
    "months": [
     11
    ],
    "events": [
     "광복로 크리스마스트리축제",
     "연말"
    ],
    "peakMonths": [
     6,
     7,
     11
    ],
    "offMonths": [
     0,
     1
    ]
   },
   "evidence": 206.1359,
   "reasons": [
    "▲ 계절 100점",
    "▲ 트렌드 99점",
    "▼ 경쟁 55점 (같은 업종 3곳)",
    "📅 광복로 크리스마스트리축제, 연말 기간"
   ]
  },
  {
   "marketId": "bujeon",
   "marketName": "부전시장",
   "fit": {
    "age": 0.7618,
    "trend": 0.0097,
    "competition": 1,
    "season": 1,
    "tourist": 0.55,
    "total": 0.3126
   },
   "revenuePerDay": 326615.0449,
   "revenueInterval": [
    213771.4346,
    499025.4556
   ],
   "profitPerDay": 163969.0269,
   "season": {
    "index": 1.257,
    "label": "peak",
    "months": [
     11
    ],
    "events": [
     "연말"
    ],
    "peakMonths": [
     5,
     8,
     11
    ],
    "offMonths": [
     1,
     10
    ]
   },
   "evidence": 175.0984,
   "reasons": [
    "▲ 경쟁 100점",
    "▲ 계절 100점",
    "▼ 트렌드 1점",
    "📅 연말 기간"
   ]
  },
  {
   "marketId": "seomyeon",
   "marketName": "서면시장",
   "fit": {
    "age": 0.954,
    "trend": 0.9946,
    "competition": 0.4066,
    "season": 0.9476,
    "tourist": 0.62,
    "total": 0.7946
   },
   "revenuePerDay": 332242.2639,
   "revenueInterval": [
    217052.5861,
    508563.035
   ],
   "profitPerDay": 161345.3584,
   "season": {
    "index": 1.087,
    "label": "normal",
    "months": [
     11
    ],
    "events": [
     "연말"
    ],
    "peakMonths": [
     5,
     6,
     7
    ],
    "offMonths": [
     0,
     1
    ]
   },
   "evidence": 160.3139,
   "reasons": [
    "▲ 트렌드 99점",
    "▲ 손님 연령 95점",
    "▼ 경쟁 41점 (같은 업종 4곳)",
    "📅 연말 기간"
   ]
  },
  {
   "marketId": "jagalchi",
   "marketName": "자갈치시장",
   "fit": {
    "age": 0.9305,
    "trend": 0.1752,
    "competition": 1,
    "season": 0.7863,
    "tourist": 0.95,
    "total": 0.6111
   },
   "revenuePerDay": 339659.0812,
   "revenueInterval": [
    222194.6766,
    519221.6718
   ],
   "profitPerDay": 153795.4487,
   "season": {
    "index": 0.9824,
    "label": "normal",
    "months": [
     11
    ],
    "events": [
     "연말"
    ],
    "peakMonths": [
     6,
     7,
     9
    ],
    "offMonths": [
     0,
     1
    ]
   },
   "evidence": 138.4479,
   "reasons": [
    "▲ 경쟁 100점",
    "▲ 관광객 95점",
    "▼ 트렌드 18점",
    "📅 연말 기간"
   ]
  },
  {
   "marketId": "ulsan-jungang",
   "marketName": "울산중앙시장",
   "fit": {
    "age": 0.9279,
    "trend": 0.2301,
    "competition": 1,
    "season": 1,
    "tourist": 0.58,
    "total": 0.6218
   },
   "revenuePerDay": 292330.4199,
   "revenueInterval": [
    191339.8621,
    446624.5216
   ],
   "profitPerDay": 147398.2519,
   "season": {
    "index": 1.1428,
    "label": "peak",
    "months": [
     11
    ],
    "events": [
     "연말"
    ],
    "peakMonths": [
     5,
     6,
     11
    ],
    "offMonths": [
     1,
     10
    ]
   },
   "evidence": 170.4691,
   "reasons": [
    "▲ 경쟁 100점",
    "▲ 계절 100점",
    "▼ 트렌드 23점",
    "📅 연말 기간"
   ]
  },
  {
   "marketId": "haeundae",
   "marketName": "해운대시장",
   "fit": {
    "age": 0.9614,
    "trend": 0.9432,
    "competition": 0.7408,
    "season": 0.5229,
    "tourist": 0.95,
    "total": 0.8642
   },
   "revenuePerDay": 342755.3829,
   "revenueInterval": [
    224272.2969,
    523833.1
   ],
   "profitPerDay": 145653.2297,
   "season": {
    "index": 0.8525,
    "label": "off",
    "months": [
     11
    ],
    "events": [
     "연말"
    ],
    "peakMonths": [
     5,
     6,
     7
    ],
    "offMonths": [
     0,
     1
    ]
   },
   "evidence": 172.5692,
   "reasons": [
    "▲ 손님 연령 96점",
    "▲ 관광객 95점",
    "▼ 계절 52점",
    "📅 연말 기간"
   ]
  },
  {
   "marketId": "masan-eosijang",
   "marketName": "마산어시장",
   "fit": {
    "age": 0.7898,
    "trend": 0.0081,
    "competition": 1,
    "season": 0.7843,
    "tourist": 0.65,
    "total": 0.3168
   },
   "revenuePerDay": 249716.0256,
   "revenueInterval": [
    158281.9408,
    393968.4661
   ],
   "profitPerDay": 123829.6153,
   "season": {
    "index": 0.9346,
    "label": "normal",
    "months": [
     11
    ],
    "events": [
     "연말"
    ],
    "peakMonths": [
     3,
     6,
     7
    ],
    "offMonths": [
     1,
     10
    ]
   },
   "evidence": 0,
   "reasons": [
    "▲ 경쟁 100점",
    "▲ 손님 연령 79점",
    "▼ 트렌드 1점",
    "📅 연말 기간"
   ]
  }
 ]
} as unknown as { report: InsightResult; ranking: MarketRanking[] };
