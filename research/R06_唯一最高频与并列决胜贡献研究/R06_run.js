// R06 唯一最高频路径与最高频并列决胜贡献拆解研究
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const R04 = path.join(DIR, '..', 'R04_完整路径选型依据研究');
const R05 = path.join(DIR, '..', 'R05_历史路径频次增量信息研究');

function fail(msg) { console.error('FAIL-FAST:', msg); process.exit(1); }
function pad(n) { return String(n).padStart(5, '0'); }
const POW25 = [390625, 15625, 625, 25, 1];
function enc(sig) { return sig.split(',').map(Number).reduce((s, z, i) => s + z * POW25[i], 0); }

const pathDetails = fs.readFileSync(path.join(R04, 'R04_path_details.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const perwindow = fs.readFileSync(path.join(R04, 'R04_perwindow.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const r05cases = JSON.parse(fs.readFileSync(path.join(R05, 'R05_library_hit_cases.json'), 'utf8'));
const draws = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'dlt_all.csv'), 'utf8').split(/\r?\n/)) { const c = line.split(','); if (!c.length || c[0].trim() === '' || c[0].trim() === '期号') continue; draws.push({ issue: c[0].trim(), nums: c.slice(2, 7).map(Number).sort((a, b) => a - b) }); }

// 训练频次独立重建
const ACT = [[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
function bands(g) {
  const order = Array.from({ length: 35 }, (_, i) => i);
  order.sort((a, b) => ((100 - g[a]) * 100 + (a + 1)) - ((100 - g[b]) * 100 + (b + 1)));
  const rank = new Array(35); order.forEach((n, r) => rank[n] = r);
  const band = new Array(35).fill(0);
  for (let i = 0; i < 35; i++) if (rank[i] >= 28) band[i] = 4;
  const mid = []; for (let i = 0; i < 35; i++) if (rank[i] >= 7 && rank[i] < 28) mid.push(i);
  mid.sort((a, b) => (Math.abs(35 * g[a] - 165) * 100 + (a + 1)) - (Math.abs(35 * g[b] - 165) * 100 + (b + 1)));
  for (let j = 0; j < 7 && j < mid.length; j++) band[mid[j]] = 2;
  const rest = mid.slice(7); rest.sort((a, b) => rank[a] - rank[b]);
  for (let j = 0; j < 7 && j < rest.length; j++) band[rest[j]] = 1;
  for (let j = 7; j < rest.length; j++) band[rest[j]] = 3;
  return band;
}
const trainFreq = new Map();
for (let t = 33; t <= 1474; t++) {
  const wd = draws.slice(t - 33, t);
  const oc = new Array(35).fill(0); for (const d of wd) for (const n of d.nums) oc[n - 1]++;
  const base = oc.slice(); for (const n of wd[0].nums) base[n - 1]--;
  const ob = bands(oc);
  const actual = draws[t].nums; const g = base.slice(); for (const n of actual) g[n - 1]++; const nb = bands(g);
  const st = [0,0,0,0,0,0]; const roles = [];
  for (const n of actual) { const o = ob[n - 1], e = nb[n - 1]; st[ACT[o][e]]++; roles.push(o * 5 + e); }
  const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
  if ([30110, 30020, 20111, 20201].includes(code)) { const sig = roles.sort((a, b) => a - b).join(','); trainFreq.set(sig, (trainFreq.get(sig) || 0) + 1); }
}
const allSigs = [...new Set(pathDetails.map(p => p.pathSig))];
if (allSigs.length !== 205) fail('不同路径不是205: ' + allSigs.length);
for (const p of pathDetails) if ((trainFreq.get(p.pathSig) || 0) !== p.trainingCount) fail('训练频次不一致 ' + p.issue + ' ' + p.pathSig);

// 研究样本与分层
const byWindow = new Map();
for (const p of pathDetails) { if (!byWindow.has(p.issue)) byWindow.set(p.issue, []); byWindow.get(p.issue).push(p); }
const perMap = new Map(perwindow.map(p => [p.issue, p]));
const rows = [];
for (const c of r05cases) {
  const issue = c.issue;
  const arr = byWindow.get(issue);
  const F = arr.map(x => x.trainingCount);
  const Fmax = Math.max(...F);
  const H = arr.filter((x, i) => F[i] === Fmax);
  const K = H.length;
  const p0 = H.slice().sort((a, b) => enc(a.pathSig) - enc(b.pathSig))[0];
  const T = arr.reduce((s, x) => s + x.comboCount, 0);
  const CH = H.reduce((s, x) => s + x.comboCount, 0);
  const C0 = p0.comboCount;
  const pH = CH / T, p0prob = C0 / T;
  const YH = c.inTop, Y0 = c.actualSig === p0.pathSig;
  const q0 = K >= 2 ? C0 / CH : null;
  const G = K === 1 ? 'G1' : 'G2';
  const R_unique = G === 'G1' ? (Y0 ? 1 : 0) - p0prob : 0;
  const R_entry = G === 'G2' ? q0 * ((YH ? 1 : 0) - pH) : 0;
  const R_tie = G === 'G2' ? ((Y0 ? 1 : 0) - q0 * (YH ? 1 : 0)) : 0;
  const lhs = (Y0 ? 1 : 0) - p0prob;
  const rhs = G === 'G1' ? R_unique : (q0 * ((YH ? 1 : 0) - pH) + ((Y0 ? 1 : 0) - q0 * (YH ? 1 : 0)));
  if (Math.abs(lhs - rhs) > 1e-10) fail('逐期恒等式失败 ' + issue);
  rows.push({
    issue, segment: Number(issue) >= 17001 && Number(issue) <= 21150 ? 'early' : 'late',
    structure: c.structure, actualCode: pad(perMap.get(issue).actualCode), actualSig: c.actualSig,
    inLibrary: true, reason: null, Fmax, K, H: H.map(x => ({ sig: x.pathSig, enc: enc(x.pathSig), combo: x.comboCount })),
    T, CH, C0, pH, p0: p0prob, q0, G, YH, Y0,
    R_unique, R_entry, R_tie, identity: { lhs, rhs },
  });
}
if (rows.length !== 92) fail('样本不是92');
const G1 = rows.filter(r => r.G === 'G1'), G2 = rows.filter(r => r.G === 'G2');
if (G1.length !== 56 || G2.length !== 36) fail('G1/G2数量错误 ' + G1.length + '/' + G2.length);
const perwindowOut = [];
for (const p of perwindow) {
  const r = rows.find(x => x.issue === p.issue);
  perwindowOut.push({
    issue: p.issue, segment: Number(p.issue) >= 17001 && Number(p.issue) <= 21150 ? 'early' : 'late',
    structure: p.structure, actualCode: pad(p.actualCode), actualSig: p.actualSig,
    inLibrary: !!r, reason: !r ? (p.empty ? '空窗' : (pad(p.actualCode) !== pad(p.structure) ? '实际结构未命中目标结构' : '实际路径不在可行训练路径库')) : null,
    Fmax: r ? r.Fmax : null, K: r ? r.K : null, G: r ? r.G : null, YH: r ? r.YH : null, Y0: r ? r.Y0 : null,
    R_unique: r ? r.R_unique : 0, R_entry: r ? r.R_entry : 0, R_tie: r ? r.R_tie : 0,
  });
}
fs.writeFileSync(path.join(DIR, 'R06_perwindow.jsonl'), perwindowOut.map(x => JSON.stringify(x)).join('\n') + '\n');

// Poisson-binomial 与分层统计
function poissonBinomial(probs) { let dp = [1]; for (const p of probs) { const nd = new Array(dp.length + 1).fill(0); for (let k = 0; k < dp.length; k++) { nd[k] += (1 - p) * dp[k]; nd[k + 1] += p * dp[k]; } dp = nd; } return dp; }
function quantile(dist, q) { let tot = dist.reduce((a, b) => a + b, 0), cum = 0; for (let k = 0; k < dist.length; k++) { cum += dist[k]; if (cum / tot >= q) return k; } return dist.length - 1; }
function layerStats(recs, pField, yField) {
  const n = recs.length;
  if (!n) return null;
  const actual = recs.filter(r => r[yField]).length;
  const expected = recs.reduce((s, r) => s + r[pField], 0);
  const probs = recs.map(r => r[pField]);
  const dp = poissonBinomial(probs);
  const mean = expected, sd = Math.sqrt(probs.reduce((s, p) => s + p * (1 - p), 0));
  return { n, actual, expected, diff: actual - expected, ER: expected > 0 ? actual / expected : null, refSd: sd, ci95: [quantile(dp, 0.025), quantile(dp, 0.975)], lowerTail: dp.slice(0, actual + 1).reduce((a, b) => a + b, 0), upperTail: dp.slice(actual).reduce((a, b) => a + b, 0) };
}
function segStats(fn) { return { all: fn(rows), early: fn(rows.filter(r => r.segment === 'early')), late: fn(rows.filter(r => r.segment === 'late')) }; }
const uniqueFrequency = segStats(recs => layerStats(recs.filter(r => r.G === 'G1'), 'p0', 'Y0'));
const tiedFrequency = segStats(recs => layerStats(recs.filter(r => r.G === 'G2'), 'pH', 'YH'));
const tiedP0 = segStats(recs => layerStats(recs.filter(r => r.G === 'G2'), 'p0', 'Y0'));
const tieCondition = rows.filter(r => r.G === 'G2' && r.YH);
const tieBreak = segStats(recs => layerStats(tieCondition.filter(r => (recs === rows ? true : recs.some(x => x.issue === r.issue))), 'q0', 'Y0'));
fs.writeFileSync(path.join(DIR, 'R06_unique_frequency.json'), JSON.stringify(uniqueFrequency, null, 2));
fs.writeFileSync(path.join(DIR, 'R06_tied_frequency.json'), JSON.stringify({ entry: tiedFrequency, p0: tiedP0 }, null, 2));
fs.writeFileSync(path.join(DIR, 'R06_tie_break_cases.json'), JSON.stringify(tieCondition, null, 2));

// 贡献拆解
function contrib(recs) {
  return { R_unique: recs.reduce((s, r) => s + r.R_unique, 0), R_entry: recs.reduce((s, r) => s + r.R_entry, 0), R_tie: recs.reduce((s, r) => s + r.R_tie, 0), totalDiff: recs.reduce((s, r) => s + ((r.Y0 ? 1 : 0) - r.p0), 0) };
}
const decomposition = { all: contrib(rows), early: contrib(rows.filter(r => r.segment === 'early')), late: contrib(rows.filter(r => r.segment === 'late')) };
for (const k of Object.keys(decomposition)) { const d = decomposition[k]; if (Math.abs(d.R_unique + d.R_entry + d.R_tie - d.totalDiff) > 1e-10) fail('贡献恒等式失败 ' + k); }
fs.writeFileSync(path.join(DIR, 'R06_contribution_decomposition.json'), JSON.stringify(decomposition, null, 2));

// 区块稳定性（每窗口三项贡献，G外记0）
function mulberry32(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const timeline = [];
for (const p of perwindow) { const r = rows.find(x => x.issue === p.issue); timeline.push({ issue: p.issue, inLib: !!r, Ru: r ? r.R_unique : 0, Re: r ? r.R_entry : 0, Rt: r ? r.R_tie : 0 }); }
function blockBoot(domain, field, blockLen = 33, B = 10000, seed = 20261227) {
  const rng = mulberry32(seed); const vals = []; const eff = []; let failed = 0;
  const n = domain.length, bl = Math.min(blockLen, n);
  for (let b = 0; b < B; b++) { const sample = []; while (sample.length < n) { const start = Math.floor(rng() * (n - bl + 1)); for (let i = 0; i < bl && sample.length < n; i++) sample.push(domain[start + i]); } const sel = sample.map(i => timeline[i]).filter(x => x.inLib); if (!sel.length) { failed++; continue; } vals.push(sel.reduce((s, x) => s + x[field], 0) / sel.length); eff.push(sel.length); }
  vals.sort((a, b) => a - b);
  return { ci95: [vals[Math.floor(0.025 * vals.length)], vals[Math.floor(0.975 * vals.length)]], B, seed, blockLen: bl, originalN: n, failed, effMin: Math.min(...eff), effMax: Math.max(...eff), effMean: eff.reduce((a, b) => a + b, 0) / eff.length };
}
const allIdx = timeline.map((_, i) => i);
const earlyIdx = timeline.map((x, i) => Number(x.issue) >= 17001 && Number(x.issue) <= 21150 ? i : -1).filter(i => i >= 0);
const lateIdx = timeline.map((x, i) => Number(x.issue) >= 22001 && Number(x.issue) <= 26147 ? i : -1).filter(i => i >= 0);
const segmentStability = {};
for (const [seg, dom] of [['all', allIdx], ['early', earlyIdx], ['late', lateIdx]]) {
  segmentStability[seg] = { R_unique: blockBoot(dom, 'Ru'), R_entry: blockBoot(dom, 'Re'), R_tie: blockBoot(dom, 'Rt') };
}
fs.writeFileSync(path.join(DIR, 'R06_segment_stability.json'), JSON.stringify(segmentStability, null, 2));

const inputAudit = { distinctPaths: allSigs.length, sample: rows.length, G1: G1.length, G2: G2.length, trainFreqChecked: pathDetails.length };
fs.writeFileSync(path.join(DIR, 'R06_input_audit.json'), JSON.stringify(inputAudit, null, 2));
const finalAudit = {
  checks: {
    sample92: rows.length === 92, G1_56: G1.length === 56, G2_36: G2.length === 36,
    G1Hits: G1.filter(r => r.Y0).length === 8, G2Entry: G2.filter(r => r.YH).length === 5, G2P0: G2.filter(r => r.Y0).length === 3,
    tieCases: JSON.stringify(tieCondition.map(r => r.issue)) === JSON.stringify(['17039', '22062', '22121', '25012', '26021']),
    tieP0: JSON.stringify(tieCondition.filter(r => r.Y0).map(r => r.issue)) === JSON.stringify(['17039', '22062', '22121']),
    totalP0: rows.filter(r => r.Y0).length === 11, totalTop: rows.filter(r => r.YH).length === 13,
    decompositionOk: Math.abs(decomposition.all.R_unique + decomposition.all.R_entry + decomposition.all.R_tie - decomposition.all.totalDiff) < 1e-10,
  },
  decomposition, uniqueFrequency, tiedFrequency, tiedP0, tieBreak,
};
if (Object.values(finalAudit.checks).some(v => !v)) fail('审计失败 ' + JSON.stringify(finalAudit.checks));
fs.writeFileSync(path.join(DIR, 'R06_final_audit.json'), JSON.stringify(finalAudit, null, 2));

console.log('G1', G1.length, 'G2', G2.length, 'G1Y0', G1.filter(r=>r.Y0).length, 'G2YH', G2.filter(r=>r.YH).length, 'G2Y0', G2.filter(r=>r.Y0).length);
console.log('decomposition', JSON.stringify(decomposition, null, 1));
console.log('unique all', JSON.stringify(uniqueFrequency.all));
console.log('tied entry all', JSON.stringify(tiedFrequency.all));
console.log('tied p0 all', JSON.stringify(tiedP0.all));
console.log('tieBreak all', JSON.stringify(tieBreak.all));
