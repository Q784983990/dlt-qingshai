const fs = require('fs');
const path = require('path');
const DIR = __dirname;

const per = fs.readFileSync(path.join(DIR, 'R02_perwindow.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const pool126 = JSON.parse(fs.readFileSync(path.join(DIR, 'R02_pool126.json'), 'utf8'));
const condBase = JSON.parse(fs.readFileSync(path.join(DIR, 'R02_conditional_baseline.json'), 'utf8'));
const high = JSON.parse(fs.readFileSync(path.join(DIR, 'R02_highhit_cases.json'), 'utf8'));

const condByIssue = new Map();
for (const c of condBase) {
  if (!condByIssue.has(c.issue)) condByIssue.set(c.issue, []);
  condByIssue.get(c.issue).push(c);
}
function findCond(issue, model) {
  const arr = condByIssue.get(issue);
  if (!arr) return null;
  return arr.find(c => c.model === model) || arr[0];
}

function distOf(arr) { const d = [0,0,0,0,0,0]; for (const x of arr) d[x]++; return d; }
function mean(a) { return a.reduce((s, x) => s + x, 0) / a.length; }

function stratified(recs, hitField) {
  const out = { S: {}, L: {} };
  for (let s = 0; s <= 5; s++) {
    const rr = recs.filter(r => r.S === s);
    const hits = rr.map(r => r[hitField]);
    out.S[s] = {
      n: rr.length, prop: rr.length / recs.length,
      meanHit: rr.length ? mean(hits) : null,
      dist: distOf(hits), ge3: hits.filter(h => h >= 3).length, ge3r: rr.length ? hits.filter(h => h >= 3).length / rr.length : null,
      ge4: hits.filter(h => h >= 4).length, ge4r: rr.length ? hits.filter(h => h >= 4).length / rr.length : null,
      five: hits.filter(h => h === 5).length, fiver: rr.length ? hits.filter(h => h === 5).length / rr.length : null,
    };
  }
  for (let l = 0; l <= 5; l++) {
    const rr = recs.filter(r => r.L === l);
    const hits = rr.map(r => r[hitField]);
    out.L[l] = {
      n: rr.length, prop: rr.length / recs.length,
      meanHit: rr.length ? mean(hits) : null,
      dist: distOf(hits), ge3: hits.filter(h => h >= 3).length, ge3r: rr.length ? hits.filter(h => h >= 3).length / rr.length : null,
      ge4: hits.filter(h => h >= 4).length, ge4r: rr.length ? hits.filter(h => h >= 4).length / rr.length : null,
      five: hits.filter(h => h === 5).length, fiver: rr.length ? hits.filter(h => h === 5).length / rr.length : null,
    };
  }
  return out;
}

function matrix(recs, hitField) {
  const M = {};
  for (let s = 0; s <= 5; s++) { M[s] = {}; for (let l = 0; l <= 5; l++) M[s][l] = { n: 0, hits: [] }; }
  for (const r of recs) { M[r.S][r.L].n++; M[r.S][r.L].hits.push(r[hitField]); }
  for (let s = 0; s <= 5; s++) for (let l = 0; l <= 5; l++) {
    const o = M[s][l];
    o.meanHit = o.n ? mean(o.hits) : null;
    o.dist = distOf(o.hits);
    delete o.hits;
  }
  return M;
}

const summary = { meta: { built: new Date().toISOString() }, stratified: {}, matrix: {}, pool126: {}, conditional: {}, highHit: {} };
const segs = { all: per, early: per.filter(r => r.segment === 'early'), late: per.filter(r => r.segment === 'late') };
for (const [seg, recs] of Object.entries(segs)) {
  summary.stratified[seg] = { M0: stratified(recs, 'm0Hit'), M2: stratified(recs, 'm2Hit') };
  summary.matrix[seg] = { M0: matrix(recs, 'm0Hit'), M2: matrix(recs, 'm2Hit') };
}

// pool126 汇总
const poolSeg = pool126.map(r => ({ ...r, segment: Number(r.issue) >= 17001 && Number(r.issue) <= 21150 ? 'early' : 'late' }));
for (const seg of ['all', 'early', 'late']) {
  const rr = seg === 'all' ? poolSeg : poolSeg.filter(x => x.segment === seg);
  const agg = { windows: rr.length, A: 0, B: 0, C: 0, D: 0, E: 0 };
  for (const r of rr) { agg.A += r.classes.A; agg.B += r.classes.B; agg.C += r.classes.C; agg.D += r.classes.D; agg.E += r.classes.E; }
  const tot = agg.A + agg.B + agg.C + agg.D + agg.E;
  agg.Aprop = agg.A / tot; agg.Bprop = agg.B / tot; agg.Cprop = agg.C / tot; agg.Dprop = agg.D / tot; agg.Eprop = agg.E / tot;
  agg.AequalsK_violations = rr.filter(r => !r.AequalsK).length;
  summary.pool126[seg] = agg;
}

// 条件基准
function poissonBinomial(probs) {
  let dp = [1];
  for (const p of probs) {
    const nd = new Array(dp.length + 1).fill(0);
    for (let k = 0; k < dp.length; k++) { nd[k] += (1 - p) * dp[k]; nd[k + 1] += p * dp[k]; }
    dp = nd;
  }
  return dp;
}
function quantiles(dist, qs) {
  const total = dist.reduce((a, b) => a + b, 0);
  const out = {};
  for (const q of qs) {
    let cum = 0, val = null;
    for (let k = 0; k < dist.length; k++) { cum += dist[k]; if (cum / total >= q) { val = k; break; } }
    out[q] = val;
  }
  return out;
}

for (const model of ['M0', 'M2']) {
  const hitField = model === 'M0' ? 'm0Hit' : 'm2Hit';
  const highRecs = per.filter(r => r[hitField] >= 4);
  const cond = { n: highRecs.length, observed: { S4: 0, L4: 0, meanL: 0 }, expected: { S4: 0, L4: 0, meanL: 0 }, probsL4: [], probsS4: [] };
  for (const r of highRecs) {
    const cb = findCond(r.issue, model);
    const dist = r[hitField] === 5 ? cb.hit5 : cb.hit4;
    const total = dist.L.reduce((a, b) => a + b, 0);
    const pL4 = (dist.L[4] + dist.L[5]) / total;
    const pS4 = (dist.S[4] + dist.S[5]) / total;
    const expL = dist.L.reduce((s, v, i) => s + i * v, 0) / total;
    cond.probsL4.push(pL4); cond.probsS4.push(pS4);
    cond.observed.L4 += r.L >= 4 ? 1 : 0;
    cond.observed.S4 += r.S >= 4 ? 1 : 0;
    cond.observed.meanL += r.L;
    cond.expected.L4 += pL4; cond.expected.S4 += pS4; cond.expected.meanL += expL;
  }
  cond.observed.meanL /= highRecs.length;
  cond.expected.meanL /= highRecs.length;
  cond.diff = { L4: cond.observed.L4 - cond.expected.L4, S4: cond.observed.S4 - cond.expected.S4, meanL: cond.observed.meanL - cond.expected.meanL };
  const dpL = poissonBinomial(cond.probsL4), dpS = poissonBinomial(cond.probsS4);
  cond.poissonBinomial = {
    L4: { mean: cond.probsL4.reduce((a, b) => a + b, 0), interval95: quantiles(dpL, [0.025, 0.975]) },
    S4: { mean: cond.probsS4.reduce((a, b) => a + b, 0), interval95: quantiles(dpS, [0.025, 0.975]) },
  };
  // 全部有效窗口联合期望：Σ (至少中4且L>=4组合数)/324632
  let jointL4 = 0, jointS4 = 0;
  for (const r of per) {
    const cb = findCond(r.issue, model);
    const total = cb.atLeast4.L.reduce((a, b) => a + b, 0);
    jointL4 += (cb.atLeast4.L[4] + cb.atLeast4.L[5]) / 324632;
    jointS4 += (cb.atLeast4.S[4] + cb.atLeast4.S[5]) / 324632;
  }
  cond.jointExpectedOverAll = { L4: jointL4, S4: jointS4 };
  summary.conditional[model] = cond;
}

summary.highHit = {
  unionSize: high.length,
  m0Ge4: per.filter(r => r.m0Hit >= 4).length,
  m2Ge4: per.filter(r => r.m2Hit >= 4).length,
  bothGe4: per.filter(r => r.m0Hit >= 4 && r.m2Hit >= 4).length,
  onlyM0: per.filter(r => r.m0Hit >= 4 && r.m2Hit < 4).length,
  onlyM2: per.filter(r => r.m0Hit < 4 && r.m2Hit >= 4).length,
  m2Five: per.filter(r => r.m2Hit === 5).length,
};

fs.writeFileSync(path.join(DIR, 'R02_similarity_summary.json'), JSON.stringify(summary, null, 2));
console.log('summary written');
console.log('highHit', JSON.stringify(summary.highHit));
for (const model of ['M0', 'M2']) console.log(model, JSON.stringify(summary.conditional[model], null, 1));
