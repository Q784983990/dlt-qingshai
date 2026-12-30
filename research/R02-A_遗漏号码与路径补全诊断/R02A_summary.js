const fs = require('fs');
const path = require('path');
const DIR = __dirname;
const R02 = path.join(DIR, '..', 'R02_动作结构与路径相似度归因研究');

const per = fs.readFileSync(path.join(R02, 'R02_perwindow.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const condBase = JSON.parse(fs.readFileSync(path.join(R02, 'R02_conditional_baseline.json'), 'utf8'));
const pool126 = JSON.parse(fs.readFileSync(path.join(R02, 'R02_pool126.json'), 'utf8'));
const completion235 = JSON.parse(fs.readFileSync(path.join(DIR, 'R02A_completion235.json'), 'utf8'));
const missing = JSON.parse(fs.readFileSync(path.join(DIR, 'R02A_missing_numbers.json'), 'utf8'));

const condByIssue = new Map();
for (const c of condBase) { if (!condByIssue.has(c.issue)) condByIssue.set(c.issue, []); condByIssue.get(c.issue).push(c); }
function findCond(issue, model) { const arr = condByIssue.get(issue); if (!arr) return null; return arr.find(c => c.model === model) || arr[0]; }

function levels(model, segment) {
  const recs = per.filter(r => (segment === 'all' ? true : r.segment === segment));
  const high = recs.filter(r => (model === 'M0' ? r.m0Hit : r.m2Hit) >= 4);
  const L = { actual: [0,0,0,0,0,0], expected: [0,0,0,0,0,0] };
  const S = { actual: [0,0,0,0,0,0], expected: [0,0,0,0,0,0] };
  for (const r of high) {
    const hit = model === 'M0' ? r.m0Hit : r.m2Hit;
    const cb = findCond(r.issue, model);
    const d = hit === 5 ? cb.hit5 : cb.hit4;
    const tot = d.L.reduce((a, b) => a + b, 0);
    L.actual[r.L]++;
    S.actual[r.S]++;
    for (let k = 0; k <= 5; k++) { L.expected[k] += d.L[k] / tot; S.expected[k] += d.S[k] / tot; }
  }
  const n = high.length;
  const make = (arr) => {
    const out = {};
    for (let k = 0; k <= 5; k++) out[k] = {
      actual: arr.actual[k], expected: arr.expected[k],
      diff: arr.actual[k] - arr.expected[k],
      actualProp: n ? arr.actual[k] / n : null, expectedProp: n ? arr.expected[k] / n : null,
    };
    return out;
  };
  return { n, L: make(L), S: make(S) };
}

const conditionalLevels = {};
for (const model of ['M0', 'M2']) {
  conditionalLevels[model] = {};
  for (const seg of ['all', 'early', 'late']) conditionalLevels[model][seg] = levels(model, seg);
}

function poolAgg(model, segment) {
  const byIssue = new Map();
  for (const r of pool126) {
    if (r.model === 'M0' && !byIssue.has(r.issue)) byIssue.set(r.issue, r);
    if (r.model === model) byIssue.set(r.issue, r);
  }
  const rr = [...byIssue.values()].filter(r => segment === 'all' ? true : (Number(r.issue) >= 17001 && Number(r.issue) <= 21150 ? 'early' : 'late') === segment);
  const agg = { windows: rr.length, A: 0, B: 0, C: 0, D: 0, E: 0 };
  for (const r of rr) { agg.A += r.classes.A; agg.B += r.classes.B; agg.C += r.classes.C; agg.D += r.classes.D; agg.E += r.classes.E; }
  const tot = agg.A + agg.B + agg.C + agg.D + agg.E;
  agg.total = tot;
  for (const k of ['A', 'B', 'C', 'D', 'E']) agg[k + 'prop'] = agg[k] / tot;
  agg.AequalsK_violations = rr.filter(r => !r.AequalsK).length;
  return agg;
}
const pool126Summary = {};
for (const model of ['M0', 'M2']) { pool126Summary[model] = {}; for (const seg of ['all', 'early', 'late']) pool126Summary[model][seg] = poolAgg(model, seg); }

// 补全方案比较：实际五码 vs 5个补全
const compSummary = {};
for (const model of ['M0', 'M2']) {
  const recs = completion235.filter(c => c.model === model);
  const perIssue = new Map();
  for (const c of recs) { if (!perIssue.has(c.issue)) perIssue.set(c.issue, []); perIssue.get(c.issue).push(c); }
  const r = per.filter(x => (model === 'M0' ? x.m0Hit === 4 : x.m2Hit === 4));
  let actualLAbove = 0, actualLEqual = 0, actualLBelow = 0;
  let actualSAbove = 0, actualSEqual = 0, actualSBelow = 0;
  const actionChanged = [], roleChanged = [];
  for (const x of r) {
    const cs = perIssue.get(x.issue) || [];
    const maxL = Math.max(...cs.map(c => c.L));
    const maxS = Math.max(...cs.map(c => c.S));
    if (x.L > maxL) actualLAbove++; else if (x.L === maxL) actualLEqual++; else actualLBelow++;
    if (x.S > maxS) actualSAbove++; else if (x.S === maxS) actualSEqual++; else actualSBelow++;
    for (const c of cs) { actionChanged.push(c.actionChangedInF); roleChanged.push(c.roleChangedInF); }
  }
  compSummary[model] = {
    nRecords: r.length,
    actualLAbove: actualLAbove, actualLEqual: actualLEqual, actualLBelow: actualLBelow,
    actualSAbove: actualSAbove, actualSEqual: actualSEqual, actualSBelow: actualSBelow,
    actionChangedInF: { total: actionChanged.reduce((a, b) => a + b, 0), records: actionChanged.length, distribution: distOf(actionChanged, 5) },
    roleChangedInF: { total: roleChanged.reduce((a, b) => a + b, 0), records: roleChanged.length, distribution: distOf(roleChanged, 5) },
  };
}

function distOf(arr, max) { const d = new Array(max + 1).fill(0); for (const x of arr) d[x]++; return d; }

const audit = {
  records: completion235.length === 235,
  dedupPeriods: new Set(completion235.map(c => c.issue + '|' + c.pool.join(','))).size === 30,
  missingCount: missing.length === 47,
  missingCategories: (() => { const m = {}; for (const x of missing) m[x.category] = (m[x.category] || 0) + 1; return m; })(),
  completionSetsPerRecord: completion235.every((c, i, arr) => { const recs = arr.filter(y => y.issue === c.issue && y.model === c.model); return recs.length === 5; }),
};

fs.writeFileSync(path.join(DIR, 'R02A_conditional_levels.json'), JSON.stringify(conditionalLevels, null, 2));
fs.writeFileSync(path.join(DIR, 'R02A_pool126_summary.json'), JSON.stringify(pool126Summary, null, 2));
fs.writeFileSync(path.join(DIR, 'R02A_audit.json'), JSON.stringify(audit, null, 2));
fs.writeFileSync(path.join(DIR, 'R02A_completion_comparison.json'), JSON.stringify(compSummary, null, 2));

console.log('audit', JSON.stringify(audit, null, 1));
console.log('completion comparison', JSON.stringify(compSummary, null, 1));
console.log('M0 all L levels', JSON.stringify(conditionalLevels.M0.all.L, null, 1));
console.log('M0 all S levels', JSON.stringify(conditionalLevels.M0.all.S, null, 1));
