// R04-A 统计补正：路径编码、平均秩相关、配对条件分布、区块重采样、活跃覆盖、审计
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const R04 = path.join(DIR, '..', 'R04_完整路径选型依据研究');

function fail(msg) { console.error('FAIL-FAST:', msg); process.exit(1); }

const pathDetails = fs.readFileSync(path.join(R04, 'R04_path_details.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const perwindow = fs.readFileSync(path.join(R04, 'R04_perwindow.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const activeRows = JSON.parse(fs.readFileSync(path.join(R04, 'R04_active_coverage.json'), 'utf8')).rows;
const replay = new Map();
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) { if (!line.trim()) continue; const r = JSON.parse(line); replay.set(String(r.issue), r); }

const POW25 = [390625, 15625, 625, 25, 1];
const POW5 = [625, 125, 25, 5, 1];
function encode(sig, pow) { return sig.split(',').map(Number).reduce((s, z, i) => s + z * pow[i], 0); }
function decode25(code) { const roles = []; let x = code; for (let i = 0; i < 5; i++) { roles.push(Math.floor(x / POW25[i])); x %= POW25[i]; } return roles; }

// ---------- 一、编码 ----------
const byWindow = new Map();
for (const p of pathDetails) {
  if (!byWindow.has(p.issue)) byWindow.set(p.issue, []);
  byWindow.get(p.issue).push(p);
}
let oldConflictWindows = 0;
let newConflictCodes = 0;
let decodeMismatch = 0;
const allCodes25 = new Set();
const allSigs = new Set();
for (const p of pathDetails) {
  const sig = p.pathSig;
  const code25 = encode(sig, POW25);
  const code5 = encode(sig, POW5);
  if (decode25(code25).join(',') !== sig.split(',').map(Number).sort((a, b) => a - b).join(',')) decodeMismatch++;
  allSigs.add(sig);
}
const uniqueCodes25 = new Set();
for (const sig of allSigs) { const c = encode(sig, POW25); if (uniqueCodes25.has(c)) newConflictCodes++; uniqueCodes25.add(c); }
for (const [issue, arr] of byWindow) {
  const codes5 = new Set(arr.map(p => encode(p.pathSig, POW5)));
  if (codes5.size < arr.length) oldConflictWindows++;
}

// 重新决胜 P0/P1
let p0Changed = 0, p1Changed = 0;
const selectedNew = new Map();
for (const [issue, arr] of byWindow) {
  const p0 = arr.slice().sort((a, b) => b.trainingCount - a.trainingCount || encode(a.pathSig, POW25) - encode(b.pathSig, POW25))[0];
  const p1 = arr.slice().sort((a, b) => b.comboCount - a.comboCount || b.trainingCount - a.trainingCount || encode(a.pathSig, POW25) - encode(b.pathSig, POW25))[0];
  const oldP0 = arr.find(x => x.selectedP0), oldP1 = arr.find(x => x.selectedP1);
  if (p0.pathSig !== oldP0.pathSig) p0Changed++;
  if (p1.pathSig !== oldP1.pathSig) p1Changed++;
  selectedNew.set(issue, { p0: p0.pathSig, p1: p1.pathSig });
}
const encodingCheck = { oldConflictWindows, decodeMismatch, newCodeCollisions: newConflictCodes, p0Changed, p1Changed };
fs.writeFileSync(path.join(DIR, 'R04A_encoding_check.json'), JSON.stringify(encodingCheck, null, 2));
if (encodingCheck.p0Changed !== 0 || encodingCheck.p1Changed !== 0) fail('修正编码后 P0/P1 出现改选');
if (oldConflictWindows !== 482) fail('旧编码冲突窗口不是482: ' + oldConflictWindows);

// ---------- 二、平均秩 Spearman ----------
function avgRanks(vals) {
  const idx = vals.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const r = new Array(vals.length);
  for (let i = 0; i < idx.length; i++) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + 1 + j + 1) / 2;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    i = j;
  }
  return r;
}
function spearman(xs, ys) {
  if (xs.length < 2) return { value: null, reason: '路径数小于2' };
  if (new Set(xs).size === 1 || new Set(ys).size === 1) return { value: null, reason: '变量方差为零' };
  const rx = avgRanks(xs), ry = avgRanks(ys);
  let num = 0, sx = 0, sy = 0;
  const mx = xs.length ? (xs.length + 1) / 2 : 0, my = (ys.length + 1) / 2;
  for (let i = 0; i < xs.length; i++) {
    num += (rx[i] - mx) * (ry[i] - my);
    sx += (rx[i] - mx) ** 2; sy += (ry[i] - my) ** 2;
  }
  if (sx === 0 || sy === 0) return { value: null, reason: '变量方差为零' };
  return { value: num / Math.sqrt(sx * sy), reason: null };
}
const rankPer = [];
for (const [issue, arr] of byWindow) {
  const xs = arr.map(p => p.trainingCount), ys = arr.map(p => p.comboCount);
  const sp = spearman(xs, ys);
  const seg = Number(issue) >= 17001 && Number(issue) <= 21150 ? 'early' : 'late';
  rankPer.push({ issue, segment: seg, structure: arr[0].structure, nPaths: arr.length, spearman: sp.value, reason: sp.reason });
}
fs.writeFileSync(path.join(DIR, 'R04A_rank_perwindow.jsonl'), rankPer.map(x => JSON.stringify(x)).join('\n') + '\n');
function rankSummary(recs) {
  const defined = recs.filter(r => r.spearman !== null && Number.isFinite(r.spearman));
  const vals = defined.map(r => r.spearman).sort((a, b) => a - b);
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const sd = Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length);
  const q = p => vals[Math.min(vals.length - 1, Math.max(0, Math.floor(p * vals.length)))];
  return {
    total: recs.length, defined: defined.length, undefined: recs.length - defined.length,
    mean, median: q(0.5), sd, q1: q(0.25), q3: q(0.75), min: vals[0], max: vals[vals.length - 1],
    positive: vals.filter(v => v > 0).length, negative: vals.filter(v => v < 0).length, zero: vals.filter(v => v === 0).length,
  };
}
const rankSummaryOut = {
  all: rankSummary(rankPer),
  early: rankSummary(rankPer.filter(r => r.segment === 'early')),
  late: rankSummary(rankPer.filter(r => r.segment === 'late')),
  byStructure: Object.fromEntries([30110, 30020, 20111, 20201].map(k => [k, rankSummary(rankPer.filter(r => r.structure === k))])),
};
fs.writeFileSync(path.join(DIR, 'R04A_rank_summary.json'), JSON.stringify(rankSummaryOut, null, 2));
if (rankSummaryOut.all.defined !== 1466 || rankSummaryOut.all.undefined !== 20) fail('平均秩有效窗口不是1466/20');

// ---------- 三、配对条件分布 ----------
const N = 324632;
const valid = perwindow.filter(p => !p.empty);
const validMap = new Map(valid.map(p => [p.issue, p]));
function conv(dist, probs) {
  // probs: {neg, zero, pos}; dist map value->prob
  const nd = new Map();
  for (const [v, p] of dist) {
    nd.set(v + 1, (nd.get(v + 1) || 0) + p * probs.pos);
    nd.set(v, (nd.get(v) || 0) + p * probs.zero);
    nd.set(v - 1, (nd.get(v - 1) || 0) + p * probs.neg);
  }
  return nd;
}
function pairedDist(recs) {
  let dist = new Map([[0, 1]]);
  for (const p of recs) {
    const p1 = p.p1.comboCount / N, p0 = p.p0.comboCount / N;
    if (p.same) dist = conv(dist, { neg: 0, zero: 1, pos: 0 });
    else dist = conv(dist, { neg: p0, zero: 1 - p0 - p1, pos: p1 });
  }
  const entries = [...dist.entries()].sort((a, b) => a[0] - b[0]);
  const total = entries.reduce((s, e) => s + e[1], 0);
  const mean = entries.reduce((s, e) => s + e[0] * e[1], 0) / total;
  const sd = Math.sqrt(entries.reduce((s, e) => s + e[0] * e[0] * e[1], 0) / total - mean * mean);
  let cum = 0, lo = null, hi = null;
  for (const [v, pr] of entries) { cum += pr / total; if (lo === null && cum >= 0.025) lo = v; if (hi === null && cum >= 0.975) hi = v; }
  const observed = recs.reduce((s, p) => s + ((p.p1.hit ? 1 : 0) - (p.p0.hit ? 1 : 0)), 0);
  const lowerTail = entries.filter(e => e[0] <= observed).reduce((s, e) => s + e[1], 0) / total;
  const upperTail = entries.filter(e => e[0] >= observed).reduce((s, e) => s + e[1], 0) / total;
  return { actualD: observed, expectedB: recs.reduce((s, p) => s + (p.p1.comboCount - p.p0.comboCount) / N, 0), R: observed - recs.reduce((s, p) => s + (p.p1.comboCount - p.p0.comboCount) / N, 0), refMean: mean, refSd: sd, ci95: [lo, hi], lowerTail, upperTail, probSum: total };
}
const changed = valid.filter(p => !p.same);
const pairedDistOut = {
  all: pairedDist(valid),
  early: pairedDist(valid.filter(p => Number(p.issue) >= 17001 && Number(p.issue) <= 21150)),
  late: pairedDist(valid.filter(p => Number(p.issue) >= 22001 && Number(p.issue) <= 26147)),
  changed: pairedDist(changed),
};
fs.writeFileSync(path.join(DIR, 'R04A_paired_distribution.json'), JSON.stringify(pairedDistOut, null, 2));

// ---------- 四、区块重采样 ----------
function mulberry32(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const timeline = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue; const r = JSON.parse(line); const issue = String(r.issue); const num = Number(issue);
  if (num >= 17001 && num <= 26147) {
    const p = validMap.get(issue);
    timeline.push({ issue, valid: !!p, changed: !!p && !p.same, R: p ? (((p.p1.hit ? 1 : 0) - (p.p0.hit ? 1 : 0)) - (p.p1.comboCount - p.p0.comboCount) / N) : null });
  }
}
function blockBoot(domain, selector, blockLen = 33, B = 10000, seed = 20261227) {
  const rng = mulberry32(seed); const vals = []; const eff = [];
  const n = domain.length; const bl = Math.min(blockLen, n);
  for (let b = 0; b < B; b++) {
    const sample = [];
    while (sample.length < n) { const start = Math.floor(rng() * (n - bl + 1)); for (let i = 0; i < bl && sample.length < n; i++) sample.push(domain[start + i]); }
    const sel = sample.map(i => timeline[i]).filter(x => selector === 'valid' ? x.valid : x.changed);
    if (!sel.length) continue;
    vals.push(sel.reduce((s, x) => s + x.R, 0) / sel.length);
    eff.push(sel.length);
  }
  vals.sort((a, b) => a - b);
  return { ci95: [vals[Math.floor(0.025 * vals.length)], vals[Math.floor(0.975 * vals.length)]], B, seed, blockLen: bl, originalN: n, effMin: Math.min(...eff), effMax: Math.max(...eff), effMean: eff.reduce((a, b) => a + b, 0) / eff.length };
}
const allIdx = timeline.map((_, i) => i);
const earlyIdx = timeline.map((x, i) => Number(x.issue) >= 17001 && Number(x.issue) <= 21150 ? i : -1).filter(i => i >= 0);
const lateIdx = timeline.map((x, i) => Number(x.issue) >= 22001 && Number(x.issue) <= 26147 ? i : -1).filter(i => i >= 0);
const blockOut = {
  all: blockBoot(allIdx, 'valid'),
  early: blockBoot(earlyIdx, 'valid'),
  late: blockBoot(lateIdx, 'valid'),
  changed: blockBoot(allIdx, 'changed'),
};
fs.writeFileSync(path.join(DIR, 'R04A_block_bootstrap.json'), JSON.stringify(blockOut, null, 2));

// ---------- 五、活跃覆盖 ----------
function C(n, r) { if (r < 0 || r > n) return 0; let c = 1; for (let i = 1; i <= r; i++) c = c * (n - i + 1) / i; return c; }
function hyper(K, x) { return C(K, x) * C(35 - K, 5 - x) / C(35, 5); }
function poissonBinomial(probs) { let dp = [1]; for (const p of probs) { const nd = new Array(dp.length + 1).fill(0); for (let k = 0; k < dp.length; k++) { nd[k] += (1 - p) * dp[k]; nd[k + 1] += p * dp[k]; } dp = nd; } return dp; }
function quantile(dist, q) { let tot = dist.reduce((a, b) => a + b, 0), cum = 0; for (let k = 0; k < dist.length; k++) { cum += dist[k]; if (cum / tot >= q) return k; } return dist.length - 1; }
function activeBaseline(recs) {
  const rows = activeRows.filter(r => recs.some(p => p.issue === r.issue));
  const p0 = rows.filter(r => r.model === 'p0'), p1 = rows.filter(r => r.model === 'p1');
  function agg(arr) {
    const n = arr.length;
    const expX = [0, 1, 2, 3, 4, 5].map(x => arr.reduce((s, r) => s + hyper(r.K, x), 0));
    const actual = [0, 1, 2, 3, 4, 5].map(x => arr.filter(r => r.hit === x).length);
    const diff = actual.map((a, i) => a - expX[i]);
    const ratio = actual.map((a, i) => expX[i] > 0 ? a / expX[i] : null);
    const meanActual = arr.reduce((s, r) => s + r.hit, 0) / n;
    const meanExpected = arr.reduce((s, r) => s + 5 * r.K / 35, 0) / n;
    const p4 = arr.map(r => 1 - hyper(r.K, 0) - hyper(r.K, 1) - hyper(r.K, 2) - hyper(r.K, 3));
    const p5 = arr.map(r => hyper(r.K, 5));
    const dp4 = poissonBinomial(p4), dp5 = poissonBinomial(p5);
    return { n, actual, expected: expX, diff, ratio, meanActual, meanExpected, ge4Actual: arr.filter(r => r.hit >= 4).length, ge4Expected: p4.reduce((a, b) => a + b, 0), ge4CI: [quantile(dp4, 0.025), quantile(dp4, 0.975)], fiveActual: arr.filter(r => r.hit === 5).length, fiveExpected: p5.reduce((a, b) => a + b, 0), fiveCI: [quantile(dp5, 0.025), quantile(dp5, 0.975)] };
  }
  return { p0: agg(p0), p1: agg(p1) };
}
const activeOut = {
  all: activeBaseline(valid),
  early: activeBaseline(valid.filter(p => Number(p.issue) >= 17001 && Number(p.issue) <= 21150)),
  late: activeBaseline(valid.filter(p => Number(p.issue) >= 22001 && Number(p.issue) <= 26147)),
  changed: activeBaseline(changed),
};
fs.writeFileSync(path.join(DIR, 'R04A_active_baseline.json'), JSON.stringify(activeOut, null, 2));

// ---------- 六、审计 ----------
function pad(n) { return String(n).padStart(5, '0'); }
const issueOrder = timeline.map(x => x.issue);
const audit = { checks: {} };
audit.checks.unique1490 = new Set(issueOrder).size === 1490 && issueOrder.length === 1490;
audit.checks.emptyIssues = JSON.stringify(perwindow.filter(p => p.empty).map(p => p.issue)) === JSON.stringify(['21046', '22043', '25002', '26147']);
audit.checks.pathDetailsUnique = new Set(pathDetails.map(p => p.issue + '|' + p.pathSig)).size === pathDetails.length && pathDetails.length === 49900;
audit.checks.eachWindowOneP0P1 = [...byWindow.keys()].every(issue => byWindow.get(issue).filter(p => p.selectedP0).length === 1 && byWindow.get(issue).filter(p => p.selectedP1).length === 1);
audit.checks.p1NotLessP0 = valid.every(p => p.p1.comboCount >= p.p0.comboCount);
audit.checks.sameHitSameActive = valid.filter(p => p.same).every(p => p.p0.hit === p.p1.hit);
audit.checks.diffCannotBothHit = valid.filter(p => !p.same).every(p => !(p.p0.hit && p.p1.hit));
audit.checks.hyperSum1 = [0, 1, 2, 3, 4, 5].map(x => hyper(18, x)).reduce((a, b) => a + b, 0) > 0.999999 && [0, 1, 2, 3, 4, 5].map(x => hyper(18, x)).reduce((a, b) => a + b, 0) < 1.000001;
audit.checks.pairedProbSum1 = Math.abs(pairedDistOut.all.probSum - 1) < 1e-9;
// 全段与早晚段加总
audit.checks.segmentSum = (valid.filter(p => Number(p.issue) >= 17001 && Number(p.issue) <= 21150).length + valid.filter(p => Number(p.issue) >= 22001 && Number(p.issue) <= 26147).length) === valid.length;
// 独立重建结构/训练库/路径命中（不使用 replay paths_hit）
let structureHit = 0, libraryHit = 0, pathHitP0 = 0;
for (const p of perwindow) {
  if (pad(p.actualCode) === pad(p.structure)) structureHit++;
  if (p.empty) continue;
  const fea = byWindow.get(p.issue) || [];
  const sigs = new Set(fea.map(x => x.pathSig));
  if (sigs.has(p.actualSig)) libraryHit++;
  if (p.actualSig === p.p0.sig) pathHitP0++;
}
audit.freezeReconstructed = { structureHit, libraryHit, pathHitP0 };
audit.checks.freeze = structureHit === 138 && libraryHit === 92 && pathHitP0 === 11;
fs.writeFileSync(path.join(DIR, 'R04A_audit.json'), JSON.stringify(audit, null, 2));

const failures = Object.entries(audit.checks).filter(([, v]) => !v);
if (failures.length) fail('审计失败: ' + JSON.stringify(failures));

console.log('encoding', JSON.stringify(encodingCheck));
console.log('rank all', JSON.stringify(rankSummaryOut.all));
console.log('paired all', JSON.stringify(pairedDistOut.all));
console.log('block all', JSON.stringify(blockOut.all));
console.log('active all', JSON.stringify({ p0ge4: activeOut.all.p0.ge4Actual, p0ge4exp: activeOut.all.p0.ge4Expected, p1ge4: activeOut.all.p1.ge4Actual, p1ge4exp: activeOut.all.p1.ge4Expected }));
console.log('audit ok');
