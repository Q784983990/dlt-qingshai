// R05 历史完整路径频次的规模控制与增量信息研究
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const R04 = path.join(DIR, '..', 'R04_完整路径选型依据研究');

function fail(msg) { console.error('FAIL-FAST:', msg); process.exit(1); }
function pad(n) { return String(n).padStart(5, '0'); }

const pathDetails = fs.readFileSync(path.join(R04, 'R04_path_details.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const perwindow = fs.readFileSync(path.join(R04, 'R04_perwindow.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const replay = new Map();
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) { if (!line.trim()) continue; const r = JSON.parse(line); replay.set(String(r.issue), r); }

const byWindow = new Map();
for (const p of pathDetails) { if (!byWindow.has(p.issue)) byWindow.set(p.issue, []); byWindow.get(p.issue).push(p); }
const perMap = new Map(perwindow.map(p => [p.issue, p]));

// ---------- 独立核验 ----------
if (perwindow.length !== 1490 || new Set(perwindow.map(p => p.issue)).size !== 1490) fail('1490 时间轴错误');
const empty = perwindow.filter(p => p.empty);
if (JSON.stringify(empty.map(p => p.issue)) !== JSON.stringify(['21046', '22043', '25002', '26147'])) fail('空窗错误');
if (pathDetails.length !== 49900 || new Set(pathDetails.map(p => p.issue + '|' + p.pathSig)).size !== 49900) fail('路径明细唯一性错误');
let structureHit = 0, libraryHit = 0, pathHitP0 = 0, libTotalOk = true;
for (const p of perwindow) {
  if (pad(p.actualCode) === pad(p.structure)) structureHit++;
  if (p.empty) continue;
  const arr = byWindow.get(p.issue) || [];
  const sigs = new Set(arr.map(x => x.pathSig));
  const inLib = sigs.has(p.actualSig);
  if (inLib) libraryHit++;
  if (p.actualSig === p.p0.sig) pathHitP0++;
  const sumCombo = arr.reduce((s, x) => s + x.comboCount, 0);
  if (sumCombo !== p.libTotal) libTotalOk = false;
}
if (structureHit !== 138 || libraryHit !== 92 || pathHitP0 !== 11 || !libTotalOk) fail('冻结核验失败 ' + JSON.stringify({ structureHit, libraryHit, pathHitP0, libTotalOk }));

// ---------- 研究样本与 U ----------
const sampleIssues = [];
const cases = [];
const timeline = [];
for (const p of perwindow) {
  const isSample = !p.empty && pad(p.actualCode) === pad(p.structure) && (byWindow.get(p.issue) || []).some(x => x.pathSig === p.actualSig);
  if (isSample) sampleIssues.push(p.issue);
  timeline.push({ issue: p.issue, sample: isSample, segment: Number(p.issue) >= 17001 && Number(p.issue) <= 21150 ? 'early' : 'late' });
}
if (sampleIssues.length !== 92) fail('研究样本不是92: ' + sampleIssues.length);

function computeU(arr) {
  const T = arr.reduce((s, x) => s + x.comboCount, 0);
  const w = arr.map(x => x.comboCount / T);
  const U = new Array(arr.length);
  const F = arr.map(x => x.trainingCount);
  for (let i = 0; i < arr.length; i++) {
    let less = 0, eq = 0;
    for (let k = 0; k < arr.length; k++) {
      if (F[k] < F[i]) less += w[k];
      else if (F[k] === F[i]) eq += w[k];
    }
    U[i] = less + 0.5 * eq;
  }
  return { T, w, U, F };
}

for (const issue of sampleIssues) {
  const arr = byWindow.get(issue);
  const { T, w, U, F } = computeU(arr);
  // 验证 Σ w_j U_j = 0.5
  const wu = w.reduce((s, x, i) => s + x * U[i], 0);
  if (Math.abs(wu - 0.5) > 1e-10) fail('加权百分位均值错误 ' + issue + ' ' + wu);
  const idx = arr.findIndex(x => x.pathSig === perMap.get(issue).actualSig);
  if (idx < 0) fail('实际路径不在可行集合 ' + issue);
  const Ua = U[idx], Fa = F[idx], Ca = arr[idx].comboCount;
  const topF = Math.max(...F);
  const tie = arr.filter((x, i) => F[i] === topF);
  const tieCombo = tie.reduce((s, x) => s + x.comboCount, 0);
  const tieProb = tieCombo / T;
  const p0 = perMap.get(issue).p0.sig;
  const inTop = Fa === topF;
  const isP0 = arr[idx].pathSig === p0;
  const cat = inTop ? (isP0 ? 'B' : 'C') : 'D';
  const noInfo = arr.length === 1 || new Set(F).size === 1;
  cases.push({ issue, structure: perMap.get(issue).structure, actualSig: perMap.get(issue).actualSig, F: Fa, C: Ca, T, U: Ua, Z: Ua - 0.5, topF, tieSize: tie.length, tieCombo, tieProb, inTop, isP0, category: cat, noInfo, weightedMean: wu });
}
fs.writeFileSync(path.join(DIR, 'R05_perwindow.jsonl'), timeline.map(x => JSON.stringify(x)).join('\n') + '\n');
fs.writeFileSync(path.join(DIR, 'R05_library_hit_cases.json'), JSON.stringify(cases, null, 2));

// ---------- 汇总 ----------
function summarize(recs) {
  const info = recs.filter(r => !r.noInfo);
  const noInfo = recs.filter(r => r.noInfo);
  const U = recs.map(r => r.U), Z = recs.map(r => r.Z);
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
  return { n: recs.length, info: info.length, noInfo: noInfo.length, Umean: mean(U), Umedian: med(U), Zmean: mean(Z), Zsum: Z.reduce((a, b) => a + b, 0), Zpos: Z.filter(z => z > 0).length, Zzero: Z.filter(z => z === 0).length, Zneg: Z.filter(z => z < 0).length, topTieActual: recs.filter(r => r.inTop).length, topTieExpected: recs.reduce((s, r) => s + r.tieProb, 0) };
}
const freqSummary = {
  all: summarize(cases),
  early: summarize(cases.filter(r => Number(r.issue) >= 17001 && Number(r.issue) <= 21150)),
  late: summarize(cases.filter(r => Number(r.issue) >= 22001 && Number(r.issue) <= 26147)),
  byStructure: Object.fromEntries([30110, 30020, 20111, 20201].map(k => [k, summarize(cases.filter(r => r.structure === k))])),
};
fs.writeFileSync(path.join(DIR, 'R05_frequency_summary.json'), JSON.stringify(freqSummary, null, 2));

// ---------- 规模控制随机参考 ----------
function mulberry32(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function simulate(recs, sims = 200000, seed = 20261227) {
  const rng = mulberry32(seed);
  const pre = recs.map(r => {
    const arr = byWindow.get(r.issue);
    const T = arr.reduce((s, x) => s + x.comboCount, 0);
    const w = arr.map(x => x.comboCount / T);
    const F = arr.map(x => x.trainingCount);
    const U = new Array(arr.length);
    for (let i = 0; i < arr.length; i++) { let less = 0, eq = 0; for (let k = 0; k < arr.length; k++) { if (F[k] < F[i]) less += w[k]; else if (F[k] === F[i]) eq += w[k]; } U[i] = less + 0.5 * eq; }
    return { U, w };
  });
  const meanZ = [], sumZ = [];
  for (let s = 0; s < sims; s++) {
    let mz = 0, sz = 0;
    for (let i = 0; i < pre.length; i++) { const { U, w } = pre[i]; let cum = 0, r = rng(); let pick = 0; for (let k = 0; k < w.length; k++) { cum += w[k]; if (r <= cum) { pick = k; break; } } mz += U[pick] - 0.5; sz += U[pick] - 0.5; }
    meanZ.push(mz / pre.length); sumZ.push(sz);
  }
  meanZ.sort((a, b) => a - b); sumZ.sort((a, b) => a - b);
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const sd = (a, m) => Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length);
  const q = (a, p) => a[Math.min(a.length - 1, Math.max(0, Math.floor(p * a.length)))];
  const actualMeanZ = recs.reduce((s, r) => s + r.Z, 0) / recs.length;
  const actualSumZ = recs.reduce((s, r) => s + r.Z, 0);
  const mMean = mean(meanZ), sdMean = sd(meanZ, mMean);
  return {
    sims, seed, actualMeanZ, refMeanZ: mMean, refSdMean: sdMean,
    meanZ95: [q(meanZ, 0.025), q(meanZ, 0.975)],
    lowerTailMean: meanZ.filter(x => x <= actualMeanZ).length / sims, upperTailMean: meanZ.filter(x => x >= actualMeanZ).length / sims,
    actualSumZ, refSumMean: mean(sumZ), refSumSd: sd(sumZ, mean(sumZ)), sumZ95: [q(sumZ, 0.025), q(sumZ, 0.975)],
    mcErrorMean: sdMean / Math.sqrt(sims), mcErrorSum: sd(sumZ, mean(sumZ)) / Math.sqrt(sims),
  };
}
function theoreticalVar(recs) {
  let total = 0;
  for (const r of recs) { const arr = byWindow.get(r.issue); const T = arr.reduce((s, x) => s + x.comboCount, 0); const w = arr.map(x => x.comboCount / T); const F = arr.map(x => x.trainingCount); const U = new Array(arr.length); for (let i = 0; i < arr.length; i++) { let less = 0, eq = 0; for (let k = 0; k < arr.length; k++) { if (F[k] < F[i]) less += w[k]; else if (F[k] === F[i]) eq += w[k]; } U[i] = less + 0.5 * eq; } total += w.reduce((s, x, i) => s + x * (U[i] - 0.5) ** 2, 0); }
  return total;
}
const weightedReference = {
  all: simulate(cases),
  early: simulate(cases.filter(r => Number(r.issue) >= 17001 && Number(r.issue) <= 21150)),
  late: simulate(cases.filter(r => Number(r.issue) >= 22001 && Number(r.issue) <= 26147)),
  theoreticalVar: { all: theoreticalVar(cases), early: theoreticalVar(cases.filter(r => Number(r.issue) >= 17001 && Number(r.issue) <= 21150)), late: theoreticalVar(cases.filter(r => Number(r.issue) >= 22001 && Number(r.issue) <= 26147)) },
};
fs.writeFileSync(path.join(DIR, 'R05_weighted_reference.json'), JSON.stringify(weightedReference, null, 2));

// ---------- 区块重采样 ----------
const timelineFull = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue; const r = JSON.parse(line); const issue = String(r.issue); const num = Number(issue);
  if (num >= 17001 && num <= 26147) {
    const c = cases.find(x => x.issue === issue);
    timelineFull.push({ issue, sample: !!c, Z: c ? c.Z : null });
  }
}
function blockBoot(domain, blockLen = 33, B = 10000, seed = 20261227) {
  const rng = mulberry32(seed); const vals = []; const eff = []; let failed = 0;
  const n = domain.length, bl = Math.min(blockLen, n);
  for (let b = 0; b < B; b++) {
    const sample = []; while (sample.length < n) { const start = Math.floor(rng() * (n - bl + 1)); for (let i = 0; i < bl && sample.length < n; i++) sample.push(domain[start + i]); }
    const sel = sample.map(i => timelineFull[i]).filter(x => x.sample);
    if (!sel.length) { failed++; continue; }
    vals.push(sel.reduce((s, x) => s + x.Z, 0) / sel.length);
    eff.push(sel.length);
  }
  vals.sort((a, b) => a - b);
  return { ci95: [vals[Math.floor(0.025 * vals.length)], vals[Math.floor(0.975 * vals.length)]], B, seed, blockLen: bl, originalN: n, failed, effMin: Math.min(...eff), effMax: Math.max(...eff), effMean: eff.reduce((a, b) => a + b, 0) / eff.length };
}
const allIdx = timelineFull.map((_, i) => i);
const earlyIdx = timelineFull.map((x, i) => Number(x.issue) >= 17001 && Number(x.issue) <= 21150 ? i : -1).filter(i => i >= 0);
const lateIdx = timelineFull.map((x, i) => Number(x.issue) >= 22001 && Number(x.issue) <= 26147 ? i : -1).filter(i => i >= 0);
const blockOut = { all: blockBoot(allIdx), early: blockBoot(earlyIdx), late: blockBoot(lateIdx) };
fs.writeFileSync(path.join(DIR, 'R05_block_bootstrap.json'), JSON.stringify(blockOut, null, 2));

// ---------- 最高频并列专项 ----------
const topTies = {
  A: cases.filter(r => r.inTop).length,
  B: cases.filter(r => r.category === 'B').length,
  C: cases.filter(r => r.category === 'C').length,
  D: cases.filter(r => r.category === 'D').length,
  expectedA: cases.reduce((s, r) => s + r.tieProb, 0),
  expectedB: cases.reduce((s, r) => { const arr = byWindow.get(r.issue); const p0 = perMap.get(r.issue).p0.sig; const T = arr.reduce((a, x) => a + x.comboCount, 0); const j = arr.find(x => x.pathSig === p0); return s + (j ? j.comboCount / T : 0); }, 0),
};
topTies.expectedC = topTies.expectedA - topTies.expectedB;
topTies.expectedD = cases.length - topTies.expectedA;
fs.writeFileSync(path.join(DIR, 'R05_top_frequency_ties.json'), JSON.stringify(topTies, null, 2));

const inputAudit = {
  pathDetails: 49900, perwindow: perwindow.length, sample: sampleIssues.length,
  freeze: { structureHit, libraryHit, pathHitP0 },
};
fs.writeFileSync(path.join(DIR, 'R05_input_audit.json'), JSON.stringify(inputAudit, null, 2));
const finalAudit = {
  checks: {
    timeline1490: perwindow.length === 1490 && new Set(perwindow.map(p => p.issue)).size === 1490,
    valid1486: perwindow.filter(p => !p.empty).length === 1486,
    pathDetailsUnique: pathDetails.length === 49900 && new Set(pathDetails.map(p => p.issue + '|' + p.pathSig)).size === 49900,
    weightsSum1: cases.every(r => Math.abs(r.weightedMean - 0.5) < 1e-10),
    freeze: structureHit === 138 && libraryHit === 92 && pathHitP0 === 11,
    segmentSum: cases.length === (freqSummary.early.n + freqSummary.late.n),
  },
  freqSummary,
};
if (Object.values(finalAudit.checks).some(v => !v)) fail('审计失败');
fs.writeFileSync(path.join(DIR, 'R05_final_audit.json'), JSON.stringify(finalAudit, null, 2));

console.log('sample', cases.length, 'noInfo', freqSummary.all.noInfo, 'Zmean', freqSummary.all.Zmean.toFixed(5), 'Zsum', freqSummary.all.Zsum.toFixed(5));
console.log('weighted all', JSON.stringify(weightedReference.all));
console.log('block all', JSON.stringify(blockOut.all));
console.log('topTies', JSON.stringify(topTies));
