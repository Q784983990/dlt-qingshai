const fs = require('fs');
const path = require('path');
const DIR = __dirname;
const R03 = path.join(DIR, '..', 'R03_逐层排除归因研究');
const e = JSON.parse(fs.readFileSync(path.join(R03, 'R03_exclusion_records.json'), 'utf8'));
const p = JSON.parse(fs.readFileSync(path.join(DIR, 'R03A_perrecord_baseline.json'), 'utf8'));
const old = JSON.parse(fs.readFileSync(path.join(R03, 'R03_summary.json'), 'utf8')).conditional;
const cons = JSON.parse(fs.readFileSync(path.join(DIR, 'R03A_consistency_check.json'), 'utf8'));
const segOf = issue => (Number(issue) >= 17001 && Number(issue) <= 21150) ? 'early' : 'late';
const diffs = {};
for (const model of ['M0', 'M2']) {
  for (const seg of ['all', 'early', 'late']) {
    const recsE = e.filter(r => r.model === model).filter(r => seg === 'all' ? true : segOf(r.issue) === seg);
    const recsP = p.filter(r => r.model === model).filter(r => seg === 'all' ? true : segOf(r.issue) === seg);
    for (const k of ['E1', 'E2', 'E3', 'E4', 'J1', 'J2', 'J3']) {
      const o = old[model][seg][k];
      const actual = k.startsWith('E') ? recsE.filter(r => r.layer === k).length : o.actual;
      const expected = k.startsWith('E') ? recsP.reduce((s, r) => s + r.E.prob[k], 0) : recsP.reduce((s, r) => s + r.J.prob[k], 0);
      diffs[`${model}|${seg}|${k}`] = { oldActual: o.actual, newActual: actual, diffActual: actual - o.actual, oldExpected: o.expected, newExpected: expected, diffExpected: expected - o.expected };
    }
  }
}
cons.conditional42Diff = diffs;
cons.conditional42AllZero = Object.values(diffs).every(d => d.diffActual === 0 && Math.abs(d.diffExpected) < 1e-12);
fs.writeFileSync(path.join(DIR, 'R03A_consistency_check.json'), JSON.stringify(cons, null, 2));
console.log('compared', Object.keys(diffs).length, 'allZero', cons.conditional42AllZero);
