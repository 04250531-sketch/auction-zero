// 상세 사례 완성도 검사 — 커밋 전에 반드시 실행: node tools/check-cases.js
// 입찰 전(answer:null) 사건마다 필수 항목이 비었는지 본다.
// 비어도 되는 경우는 사건 항목 miss:{항목:'이유'}에 공식 자료로 확인 못 한 이유를 적은 것뿐이다.
// 빈 항목이 하나라도 있으면 exit 1 → 커밋하지 말고 그 항목을 먼저 찾는다.
const fs = require('fs');
const src = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const i = src.indexOf('var GZ = [');
let d = 0, j = src.indexOf('[', i), e;
for (let k = j; k < src.length; k++) { if (src[k] === '[') d++; else if (src[k] === ']') { d--; if (!d) { e = k; break; } } }
const GZ = eval(src.slice(j, e + 1));
// 배열 빈 칸(줄 끝 쉼표 중복 ",,")은 find 등에서 앱 오류를 낸다 → 바로 실패
{ let h = 0; for (let k = 0; k < GZ.length; k++) if (!(k in GZ) || !GZ[k]) h++; if (h) { console.log(`[오류] GZ 배열에 빈 칸 ${h}개 (",," 확인)`); process.exit(1); } }
const isApt = c =>/아파트/.test(c.kind || '');
const need = c => {
  const r = ['lat', 'lng', 'station', 'built', 'units', 'sup', 'rights', 'clue', 'appraisal', 'min', 'date', 'chk'];
  if (!c.comps && !c.mktHint) r.push('comps'); // comps.it:[] 는 '비교할 거래 없음'을 확인한 것이라 통과
  if (c.comps && c.comps.st && c.comps.st <= 2) r.push('vol');
  return r;
};
let bad = 0;
GZ.filter(c => !c.answer).forEach(c => {
  const miss = need(c).filter(k => {
    if (k === 'comps') return true;
    const v = c[k];
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return !(c.miss && c.miss[k]);
    return false;
  });
  if (miss.length) { bad++; console.log(c.id, c.name, '→ 비어 있음:', miss.join(', ')); }
});
// ── 정확도 검사(숫자끼리 맞는지) ── 오류는 exit 1, 경고는 원문 대조로 확인 후 c.ok:{항목:'확인 내용'}을 적으면 통과
const M = s => { const m = String(s || '').match(/(\d+)월\s*(\d+)일/); return m ? [+m[1], +m[2]] : null; };
const today = new Date(Date.now() + 9 * 3600e3); // KST
const dayOf = c => { const md = M(c.date); if (!md) return null; let y = today.getUTCFullYear(); const d = Date.UTC(y, md[0] - 1, md[1]); const t = Date.UTC(y, today.getUTCMonth(), today.getUTCDate()); return Math.round(((d - t) / 864e5 < -180 ? Date.UTC(y + 1, md[0] - 1, md[1]) - t : d - t) / 864e5); };
let err = 0, warn = 0;
const E = (c, m) => { err++; console.log('[오류]', c.id, c.name, '→', m); };
const W = (c, k, m) => { if (c.ok && c.ok[k]) return; warn++; console.log('[경고]', c.id, c.name, '→', m); };
GZ.forEach(c => {
  const a = c.appraisal, mn = c.min, f = c.fails || 0;
  if (a && mn && mn > a) E(c, `최저가(${mn})가 감정가(${a})보다 큼`);
  if (a && mn && f === 0 && mn !== a) W(c, 'min', `유찰 0회인데 최저가≠감정가 (${Math.round(mn / a * 1000) / 10}%)`);
  if (a && mn && f > 0) { const r = mn / a, lo = Math.pow(0.7, f) * 0.97, hi = Math.pow(0.8, f) * 1.03; if (r < lo || r > hi) W(c, 'min', `유찰 ${f}회와 최저가 비율 ${Math.round(r * 1000) / 10}%가 안 맞음(보통 ${Math.round(lo * 1000) / 10}~${Math.round(hi * 1000) / 10}%). 법원 화면으로 확인`); }
  if (c.answer && a && (c.answer < mn * 0.999 || c.answer > a * 3)) E(c, `낙찰가(${c.answer})가 최저가보다 작거나 감정가의 3배 초과`);
  if (!c.answer) { const d = dayOf(c); if (d !== null && d < 0) W(c, 'date', `입찰일(${c.date})이 지났는데 결과 없음 → 결과 반영 필요`); }
  if (c.comps && c.comps.it) c.comps.it.forEach((it, n) => {
    const [lb, , dist, m2, , ym, won] = it;
    if (!(won > 1e6 && won < 2e10)) E(c, `비교 거래 ${n + 1} 금액 이상(${won})`);
    if (/같은 (단지|건물)/.test(lb) && dist) E(c, `비교 거래 ${n + 1} '같은 단지'인데 거리 ${dist}m`);
    if (!/같은/.test(lb) && !dist) W(c, 'comps', `비교 거래 ${n + 1} 근처 거래인데 거리 0`);
    if (!/^\d{4}\.\d{1,2}$/.test(String(ym))) E(c, `비교 거래 ${n + 1} 계약월 형식(${ym})`);
    if (/같은 평형/.test(lb) && Math.abs(m2 - parseFloat(c.size)) > 3) W(c, 'comps', `비교 거래 ${n + 1} '같은 평형'인데 면적 차이 ${Math.round(Math.abs(m2 - parseFloat(c.size)) * 10) / 10}㎡`);
  });
  const sp = Array.isArray(c.sup) ? c.sup[0] : c.sup, sz = parseFloat(c.size);
  if (sp && sz && (sp < sz || sp > sz * 1.9)) W(c, 'sup', `공급면적(${sp})이 전용(${sz})과 안 맞음`);
  if (typeof c.built === 'number' && (c.built < 1960 || c.built > today.getUTCFullYear())) E(c, `준공연도 이상(${c.built})`);
  if (c.lat && !(c.lat > 36.8 && c.lat < 38.4 && c.lng > 126.3 && c.lng < 127.9)) E(c, `좌표가 서울·경기 밖(${c.lat}, ${c.lng})`);
});
console.log(`정확도 검사: 오류 ${err}건, 경고 ${warn}건` + (warn ? ' (경고는 원문과 대조해 고치거나, 맞으면 c.ok:{항목:\'확인 내용\'} 기록)' : ''));
bad += err + warn;
console.log(bad ? `\n통과 못 함 ${bad}건. 빈칸은 채우거나 miss:{항목:'이유'}, 오류는 고치고, 경고는 원문 대조 후 고치거나 ok:{항목:'확인 내용'}을 적은 뒤 다시 실행.` : '모든 입찰 전 사건 완성 ✓');
process.exit(bad ? 1 : 0);
