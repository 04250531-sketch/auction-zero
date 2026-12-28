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
const isApt = c => /아파트/.test(c.kind || '');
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
console.log(bad ? `\n미완성 ${bad}건. 채우거나, 공식 자료에 없으면 miss:{항목:'이유'}를 적은 뒤 다시 실행.` : '모든 입찰 전 사건 완성 ✓');
process.exit(bad ? 1 : 0);
