# 홍성군 시장별 방문객(2019, 1~365일차) 엑셀 → public/data/visitors-hongseong.json
# 시장마다 요일별(0=일 ~ 6=토) 평균 방문객과 1년 평균을 만들어요. 앱의 수익 계산과 요일별 그래프에 써요.
# 실행: python -X utf8 tools/build-visitors.py "엑셀 경로"
import json, statistics as st, sys, xml.etree.ElementTree as ET, zipfile

src = sys.argv[1]
z = zipfile.ZipFile(src)
ns = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
ss = [''.join(t.text or '' for t in si.iter(ns + 't')) for si in ET.fromstring(z.read('xl/sharedStrings.xml')).iter(ns + 'si')]
rows = []
for r in ET.fromstring(z.read('xl/worksheets/sheet1.xml')).iter(ns + 'row'):
    vals = []
    for c in r.iter(ns + 'c'):
        v = c.find(ns + 'v')
        x = None if v is None else v.text
        if c.get('t') == 's' and x is not None:
            x = ss[int(x)]
        vals.append(x)
    rows.append(vals)

title = rows[0][0]
head = rows[1]
names = [h for h in head[3:] if h]
days = [r for r in rows[2:] if r and r[0] and r[0].isdigit()]
note = next((r[0] for r in rows if r and r[0] and r[0].startswith('출처')), '')
WD = {'일': 0, '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6}

markets = {}
for i, name in enumerate(names):
    by = [[] for _ in range(7)]
    for r in days:
        by[WD[r[2]]].append(float(r[3 + i]))
    allv = [x for d in by for x in d]
    markets[name] = {
        'mean': round(st.mean(allv)),
        'byWeekday': [round(st.mean(d)) for d in by],  # 0=일 ~ 6=토
        'min': round(min(allv)),
        'max': round(max(allv)),
    }

out = {
    'source': '홍성군 시장별 방문객 수 (2019-01-01 ~ 2019-12-31, 365일)',
    'title': title,
    'note': note,
    'year': 2019,
    'markets': markets,
}
with open('public/data/visitors-hongseong.json', 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print('시장', len(markets), '개 저장:', ', '.join(markets))
