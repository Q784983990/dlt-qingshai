// R07 开奖前最高频路径唯一性与前区九码实际命中研究
// 严格按任务书十六节交付。数据流冻结，统计输出层修正。
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const R04 = path.join(DIR, '..', 'R04_完整路径选型依据研究');
const R01F = path.join(DIR, '..', 'R01_平均覆盖对照研究', 'R01_perwindow.jsonl');

function fail(msg) { console.error('FAIL-FAST:', msg); process.exit(1); }
function pad(n) { return String(n).padStart(5, '0'); }

// ---- 冻结输入 ----
const pathDetails = fs.readFileSync(path.join(R04, 'R04_path_details.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const perwindow = fs.readFileSync(path.join(R04, 'R04_perwindow.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim()).map(JSON.parse);
const r01map = new Map();
for (const line of fs.readFileSync(R01F, 'utf8').split(/\r?\n/)) { if (!line.trim()) continue; const r = JSON.parse(line); r01map.set(r.issue, r); }
const replay = new Map();
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) { if (!line.trim()) continue; const r = JSON.parse(line); replay.set(String(r.issue), r); }
const draws = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'dlt_all.csv'), 'utf8').split(/\r?\n/)) {
  const c = line.split(',');
  if (!c.length || c[0].trim() === '' || c[0].trim() === '期号') continue;
  draws.push({ issue: c[0].trim(), nums: c.slice(2, 7).map(Number).sort((a, b) => a - b) });
}

const N = 324632;
const seg = (iss) => (Number(iss) >= 17001 && Number(iss) <= 21150 ? 'early' : 'late');

// ---- 训练频次独立重建（动作结构 -> 训练频次）----
// 动作分类：五档(0..4) x 五档 -> 六类动作 0..5，代码 30110/30020/20111/20201 表示动作1..5的计数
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
  const wd = draws.slice(t - 33, t); const oc = new Array(35).fill(0); for (const d of wd) for (const n of d.nums) oc[n - 1]++;
  const base = oc.slice(); for (const n of wd[0].nums) base[n - 1]--;
  const ob = bands(oc); const actual = draws[t].nums; const g = base.slice(); for (const n of actual) g[n - 1]++; const nb = bands(g);
  const st = [0,0,0,0,0,0]; const roles = [];
  for (const n of actual) { const o = ob[n - 1], e = nb[n - 1]; st[ACT[o][e]]++; roles.push(o * 5 + e); }
  const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
  if ([30110, 30020, 20111, 20201].includes(code)) { const sig = roles.sort((a, b) => a - b).join(','); trainFreq.set(sig, (trainFreq.get(sig) || 0) + 1); }
}
// 核对重建的训练频次与冻结 pathDetails.trainingCount 一致
for (const p of pathDetails) if ((trainFreq.get(p.pathSig) || 0) !== p.trainingCount) fail('训练频次不一致 ' + p.issue + ' ' + p.pathSig);

// ---- 分组：G0/G1/G2 ----
const byWindow = new Map();
for (const p of pathDetails) { if (!byWindow.has(p.issue)) byWindow.set(p.issue, []); byWindow.get(p.issue).push(p); }
// 每期 P0 指定路径（直接取 selectedP0）
const p0ByWindow = new Map();
for (const arr of byWindow.values()) { const s = arr.find(x => x.selectedP0); if (s) p0ByWindow.set(s.issue, s); }

const rows = [];
for (const p of perwindow) {
  const seg_ = seg(p.issue);
  if (p.empty) {
    rows.push({ issue: p.issue, segment: seg_, G: 'G0', structure: p.structure, actualCode: pad(p.actualCode), actualSig: p.actualSig });
    continue;
  }
  const arr = byWindow.get(p.issue);
  const Fmax = Math.max(...arr.map(x => x.trainingCount));
  const K = arr.filter(x => x.trainingCount === Fmax).length;
  const G = K === 1 ? 'G1' : 'G2';
  // P0 指定路径（冻结口径：selectedP0）
  const p0 = p0ByWindow.get(p.issue);
  if (!p0) fail('缺P0 ' + p.issue);
  const C0 = p0.comboCount;
  const p0prob = C0 / N;
  const Y0 = (p.actualSig === p0.pathSig) ? 1 : 0;
  const r1 = r01map.get(p.issue);
  const actual = replay.get(p.issue).actual.map(Number).sort((a, b) => a - b);
  const hitM0 = r1.m0Pool.filter(n => actual.includes(n)).length;
  const hitM2 = r1.m2Pool.filter(n => actual.includes(n)).length;
  rows.push({
    issue: p.issue, segment: seg_, G, structure: p.structure,
    actualCode: pad(p.actualCode), actualSig: p.actualSig,
    Fmax, K, C_structure: p.structureCount, C_library: p.libTotal, C0, p0prob,
    p_structure: p.structureCount / N, p_library: p.libTotal / N, Y0, R0: Y0 - p0prob,
    structureHit: pad(p.actualCode) === pad(p.structure),
    libraryHit: arr.some(x => x.pathSig === p.actualSig),
    pathHit: Y0 === 1,
    hitM0, hitM2, poolM0: r1.m0Pool, poolM2: r1.m2Pool,
  });
}
const G0 = rows.filter(r => r.G === 'G0'), G1 = rows.filter(r => r.G === 'G1'), G2 = rows.filter(r => r.G === 'G2');
if (G1.length !== 713 || G2.length !== 773 || G0.length !== 4) fail('G0/G1/G2数量错误 ' + G0.length + '/' + G1.length + '/' + G2.length);
if (rows.filter(r => r.G !== 'G0' && r.structureHit).length !== 137) fail('有效结构命中不是137');
if (rows.filter(r => r.G !== 'G0' && r.libraryHit).length !== 92) fail('训练库命中不是92');
if (G1.filter(r => r.libraryHit).length !== 56 || G2.filter(r => r.libraryHit).length !== 36) fail('G1/G2入库错误');
if (G1.filter(r => r.pathHit).length !== 8 || G2.filter(r => r.pathHit).length !== 3) fail('G1/G2指定路径错误');
fs.writeFileSync(path.join(DIR, 'R07_perwindow.jsonl'), rows.map(x => JSON.stringify(x)).join('\n') + '\n');

// ---- 统计工具 ----
function comb(n, k) { if (k < 0 || k > n) return 0; let v = 1; for (let i = 1; i <= k; i++) v = v * (n - i + 1) / i; return v; }
function poissonBinomial(probs) { let dp = [1]; for (const p of probs) { const nd = new Array(dp.length + 1).fill(0); for (let k = 0; k < dp.length; k++) { nd[k] += (1 - p) * dp[k]; nd[k + 1] += p * dp[k]; } dp = nd; } return dp; }
function quantile(dist, q) { let tot = dist.reduce((a, b) => a + b, 0), cum = 0; for (let k = 0; k < dist.length; k++) { cum += dist[k]; if (cum / tot >= q) return k; } return dist.length - 1; }
function binomDist(n, p) { const d = []; for (let k = 0; k <= n; k++) d.push(comb(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k)); return d; }
function binomCI(n, p) { const d = binomDist(n, p); return [quantile(d, 0.025), quantile(d, 0.975)]; }
// 通用二项事件统计：recs 中 yField 为 1/0，pField 为每期概率
function groupStats(recs, pField, yField) {
  const n = recs.length;
  const actual = recs.filter(r => r[yField]).length;
  const probs = recs.map(r => r[pField]);
  const expected = probs.reduce((a, b) => a + b, 0);
  const dp = poissonBinomial(probs);
  const lowerTail = dp.slice(0, actual + 1).reduce((a, b) => a + b, 0);
  const upperTail = dp.slice(actual).reduce((a, b) => a + b, 0);
  return { n, actual, rate: actual / n, expected, diff: actual - expected, ER: expected > 0 ? actual / expected : null, ci95: [quantile(dp, 0.025), quantile(dp, 0.975)], lowerTail, upperTail };
}

// ---- 六、完整路径规模控制（p0prob 为每期概率）----
const pathBaseline = {};
for (const g of ['G1', 'G2']) {
  const recs = rows.filter(r => r.G === g);
  pathBaseline[g] = {
    all: groupStats(recs, 'p0prob', 'pathHit'),
    early: groupStats(recs.filter(r => r.segment === 'early'), 'p0prob', 'pathHit'),
    late: groupStats(recs.filter(r => r.segment === 'late'), 'p0prob', 'pathHit'),
  };
}
const g1R0 = G1.reduce((s, r) => s + r.R0, 0) / G1.length, g2R0 = G2.reduce((s, r) => s + r.R0, 0) / G2.length;
pathBaseline.meanR0 = { G1: g1R0, G2: g2R0, diff: g1R0 - g2R0 };
fs.writeFileSync(path.join(DIR, 'R07_path_baseline.json'), JSON.stringify(pathBaseline, null, 2));

// ---- 七、结构与训练库命中归因（概率用 C/N）----
const layer = {};
for (const g of ['G1', 'G2']) {
  const recs = rows.filter(r => r.G === g);
  layer[g] = {
    structure: groupStats(recs, 'p_structure', 'structureHit'),
    library: groupStats(recs, 'p_library', 'libraryHit'),
    path: groupStats(recs, 'p0prob', 'pathHit'),
  };
}
fs.writeFileSync(path.join(DIR, 'R07_structure_library.json'), JSON.stringify(layer, null, 2));

// ---- 八、九码实际命中研究 ----
function hitStats(recs, field) {
  const hits = recs.map(r => r[field]);
  const d = [0,0,0,0,0,0]; for (const h of hits) d[h]++;
  const n = recs.length;
  return { n, total: hits.reduce((a, b) => a + b, 0), mean: hits.reduce((a, b) => a + b, 0) / n, dist: d, ge3: hits.filter(h => h >= 3).length, ge3r: hits.filter(h => h >= 3).length / n, ge4: hits.filter(h => h >= 4).length, ge4r: hits.filter(h => h >= 4).length / n, five: hits.filter(h => h === 5).length, fiver: hits.filter(h => h === 5).length / n };
}
const poolHit = { M0: {}, M2: {} };
for (const model of ['M0', 'M2']) {
  const field = model === 'M0' ? 'hitM0' : 'hitM2';
  poolHit[model] = {
    allValid: hitStats(rows.filter(r => r.G !== 'G0'), field),
    G1: { all: hitStats(G1, field), early: hitStats(G1.filter(r => r.segment === 'early'), field), late: hitStats(G1.filter(r => r.segment === 'late'), field) },
    G2: { all: hitStats(G2, field), early: hitStats(G2.filter(r => r.segment === 'early'), field), late: hitStats(G2.filter(r => r.segment === 'late'), field) },
  };
}
fs.writeFileSync(path.join(DIR, 'R07_pool_hit_summary.json'), JSON.stringify(poolHit, null, 2));

// ---- 九、固定九码均匀参考（超几何）----
function C(n, r) { if (r < 0 || r > n) return 0; let c = 1; for (let i = 1; i <= r; i++) c = c * (n - i + 1) / i; return c; }
const HG = [0,1,2,3,4,5].map(x => C(9, x) * C(26, 5 - x) / C(35, 5));
const hgMean = HG.reduce((s, p, k) => s + k * p, 0), hgGe3 = HG.slice(3).reduce((a, b) => a + b, 0), hgGe4 = HG.slice(4).reduce((a, b) => a + b, 0), hgFive = HG[5];
const fixedRef = { mean: hgMean, ge3: hgGe3, ge4: hgGe4, five: hgFive, dist: HG };
const groupRef = {};
for (const g of ['G1', 'G2']) {
  const recs = rows.filter(r => r.G === g); const n = recs.length;
  groupRef[g] = {
    n,
    meanExpected: n * hgMean, ge3Expected: n * hgGe3, ge4Expected: n * hgGe4, fiveExpected: n * hgFive,
    ge4CI: binomCI(n, hgGe4), fiveCI: binomCI(n, hgFive),
  };
}
fs.writeFileSync(path.join(DIR, 'R07_fixed_reference.json'), JSON.stringify({ fixedRef, groupRef }, null, 2));

// ---- 十、G1 vs G2 直接比较 ----
function fisher2x2(a, b, c, d) {
  const n = a + b + c + d;
  const row1 = a + b, row2 = c + d, col1 = a + c;
  const obs = comb(row1, a) * comb(row2, c) / comb(n, col1);
  let p = 0;
  for (let x = Math.max(0, row1 - (n - col1)); x <= Math.min(row1, col1); x++) {
    const pr = comb(row1, x) * comb(row2, col1 - x) / comb(n, col1);
    if (pr <= obs + 1e-15) p += pr;
  }
  return Math.min(1, p);
}
function comp(pred) { // pred: r => boolean
  const g1y = G1.filter(pred), g2y = G2.filter(pred);
  const a = g1y.length, b = G1.length - a, c = g2y.length, d = G2.length - c;
  const p1 = a / G1.length, p2 = c / G2.length;
  return { p1, p2, diff: p1 - p2, riskRatio: p2 > 0 ? p1 / p2 : null, table: { a, b, c, d }, fisherP: fisher2x2(a, b, c, d) };
}
const groupComparison = {
  M0: {
    ge3: comp(r => r.hitM0 >= 3),
    ge4: comp(r => r.hitM0 >= 4),
    five: comp(r => r.hitM0 === 5),
    mean: { G1: hitStats(G1, 'hitM0').mean, G2: hitStats(G2, 'hitM0').mean, diff: hitStats(G1, 'hitM0').mean - hitStats(G2, 'hitM0').mean },
    R0: { G1: g1R0, G2: g2R0, diff: g1R0 - g2R0 },
  },
  M2: {
    ge3: comp(r => r.hitM2 >= 3),
    ge4: comp(r => r.hitM2 >= 4),
    five: comp(r => r.hitM2 === 5),
    mean: { G1: hitStats(G1, 'hitM2').mean, G2: hitStats(G2, 'hitM2').mean, diff: hitStats(G1, 'hitM2').mean - hitStats(G2, 'hitM2').mean },
  },
};
fs.writeFileSync(path.join(DIR, 'R07_group_comparison.json'), JSON.stringify(groupComparison, null, 2));

// ---- 十一、区块稳定性研究（移动块bootstrap）----
function mulberry32(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const timeline = rows;
function blockBoot(domain, blockLen = 33, B = 10000, seed = 20261227) {
  const rng = mulberry32(seed);
  const out = { mean: [], ge3: [], ge4: [], five: [], R0: [] };
  const effG1 = [], effG2 = []; let failed = 0;
  const n = domain.length, bl = Math.min(blockLen, n);
  for (let b = 0; b < B; b++) {
    const sample = [];
    while (sample.length < n) { const start = Math.floor(rng() * (n - bl + 1)); for (let i = 0; i < bl && sample.length < n; i++) sample.push(domain[start + i]); }
    const s1 = sample.filter(i => timeline[i].G === 'G1').map(i => timeline[i]);
    const s2 = sample.filter(i => timeline[i].G === 'G2').map(i => timeline[i]);
    if (!s1.length || !s2.length) { failed++; continue; }
    const mean = a => a.reduce((s, r) => s + r, 0) / a.length;
    out.mean.push(mean(s1.map(r => r.hitM0)) - mean(s2.map(r => r.hitM0)));
    out.ge3.push(mean(s1.map(r => r.hitM0 >= 3 ? 1 : 0)) - mean(s2.map(r => r.hitM0 >= 3 ? 1 : 0)));
    out.ge4.push(mean(s1.map(r => r.hitM0 >= 4 ? 1 : 0)) - mean(s2.map(r => r.hitM0 >= 4 ? 1 : 0)));
    out.five.push(mean(s1.map(r => r.hitM0 === 5 ? 1 : 0)) - mean(s2.map(r => r.hitM0 === 5 ? 1 : 0)));
    out.R0.push(mean(s1.map(r => r.R0)) - mean(s2.map(r => r.R0)));
    effG1.push(s1.length); effG2.push(s2.length);
  }
  const q = a => { a.sort((x, y) => x - y); return [a[Math.floor(0.025 * a.length)], a[Math.floor(0.975 * a.length)]]; };
  return {
    mean: q(out.mean), ge3: q(out.ge3), ge4: q(out.ge4), five: q(out.five), R0: q(out.R0),
    failed, B, seed, blockLen: bl, originalN: n,
    effG1: [Math.min(...effG1), Math.max(...effG1), effG1.reduce((a, b) => a + b, 0) / effG1.length],
    effG2: [Math.min(...effG2), Math.max(...effG2), effG2.reduce((a, b) => a + b, 0) / effG2.length],
  };
}
const allIdx = timeline.map((_, i) => i);
const earlyIdx = timeline.map((r, i) => r.segment === 'early' ? i : -1).filter(i => i >= 0);
const lateIdx = timeline.map((r, i) => r.segment === 'late' ? i : -1).filter(i => i >= 0);
const blockOut = { all: blockBoot(allIdx), early: blockBoot(earlyIdx), late: blockBoot(lateIdx) };
fs.writeFileSync(path.join(DIR, 'R07_block_bootstrap.json'), JSON.stringify(blockOut, null, 2));

// ---- 十二、至少命中4个的案例明细 ----
function activeSet(arr, pathSig) { const p = arr.find(x => x.pathSig === pathSig); return p ? p.active : []; }
function highCases(field) {
  return rows.filter(r => r.G !== 'G0' && r[field] >= 4).map(r => {
    const actual = replay.get(r.issue).actual.map(Number).sort((a, b) => a - b);
    const pool = field === 'hitM0' ? r.poolM0 : r.poolM2;
    const hitNums = actual.filter(n => pool.includes(n)).sort((a, b) => a - b);
    const miss = actual.filter(n => !pool.includes(n));
    const arr = byWindow.get(r.issue);
    const p0 = p0ByWindow.get(r.issue);
    const targetActive = activeSet(arr, p0.pathSig); // 目标路径活跃集合
    const eligibleCover = actual.filter(n => targetActive.includes(n)).length; // 实际5号码在目标路径活跃集合中的资格覆盖
    return {
      issue: r.issue, G: r.G, segment: r.segment, structure: r.structure,
      K: r.K, Fmax: r.Fmax,
      actual, pool, hitNums, miss,
      actualSig: r.actualSig, targetPath: p0.pathSig,
      structureHit: r.structureHit, libraryHit: r.libraryHit, pathHit: r.pathHit,
      targetActive, eligibleCover,
    };
  });
}
const highhit = { M0: highCases('hitM0'), M2: highCases('hitM2') };
fs.writeFileSync(path.join(DIR, 'R07_highhit_cases.json'), JSON.stringify(highhit, null, 2));

// ---- 十三、结构构成与标准化 ----
const structureAdjusted = {};
for (const g of ['G1', 'G2']) {
  const recs = rows.filter(r => r.G === g);
  structureAdjusted[g] = Object.fromEntries([30110, 30020, 20111, 20201].map(k => {
    const rr = recs.filter(r => r.structure === k);
    return [k, { n: rr.length, meanM0: rr.length ? rr.reduce((s, r) => s + r.hitM0, 0) / rr.length : null, ge3M0: rr.filter(r => r.hitM0 >= 3).length, ge4M0: rr.filter(r => r.hitM0 >= 4).length, fiveM0: rr.filter(r => r.hitM0 === 5).length }];
  }));
}
// 共同结构权重标准化对照（合并可比较结构窗口占比归一化）
const commonStructures = [30110, 30020, 20111, 20201].filter(k => {
  const g1 = structureAdjusted.G1[k], g2 = structureAdjusted.G2[k];
  return g1.n > 0 && g2.n > 0;
});
const mergedWeights = {};
let weightSum = 0;
for (const k of commonStructures) { const w = structureAdjusted.G1[k].n + structureAdjusted.G2[k].n; mergedWeights[k] = w; weightSum += w; }
const standardized = { commonStructures, weights: {} };
for (const k of commonStructures) standardized.weights[k] = mergedWeights[k] / weightSum;
const adjGe4 = { G1: 0, G2: 0 }, adjMean = { G1: 0, G2: 0 };
for (const k of commonStructures) {
  const w = standardized.weights[k];
  adjMean.G1 += w * structureAdjusted.G1[k].meanM0; adjMean.G2 += w * structureAdjusted.G2[k].meanM0;
  adjGe4.G1 += w * (structureAdjusted.G1[k].ge4M0 / structureAdjusted.G1[k].n);
  adjGe4.G2 += w * (structureAdjusted.G2[k].ge4M0 / structureAdjusted.G2[k].n);
}
structureAdjusted.standardized = { commonStructures, weights: standardized.weights, adjustedMeanM0: adjMean, adjustedGe4RateM0: adjGe4 };
fs.writeFileSync(path.join(DIR, 'R07_structure_adjusted.json'), JSON.stringify(structureAdjusted, null, 2));

// ---- 十四、冻结检查点 ----
const inputAudit = { perwindow: perwindow.length, valid: G1.length + G2.length, empty: G0.length, distinctPaths: new Set(pathDetails.map(p => p.pathSig)).size };
fs.writeFileSync(path.join(DIR, 'R07_input_audit.json'), JSON.stringify(inputAudit, null, 2));
const m0v = hitStats(rows.filter(r => r.G !== 'G0'), 'hitM0');
const m2v = hitStats(rows.filter(r => r.G !== 'G0'), 'hitM2');
const finalAudit = {
  checks: {
    timeline: rows.length === 1490 && new Set(rows.map(r => r.issue)).size === 1490,
    groups: G0.length === 4 && G1.length === 713 && G2.length === 773,
    structureHit: rows.filter(r => r.G !== 'G0' && r.structureHit).length === 137,
    libraryHit: rows.filter(r => r.G !== 'G0' && r.libraryHit).length === 92,
    g1lib: G1.filter(r => r.libraryHit).length === 56, g2lib: G2.filter(r => r.libraryHit).length === 36,
    g1path: G1.filter(r => r.pathHit).length === 8, g2path: G2.filter(r => r.pathHit).length === 3,
    m0Totals: m0v.total === 1995 && m0v.ge4 === 25 && m0v.five === 0,
    m2Totals: m2v.total === 1987 && m2v.ge4 === 23 && m2v.five === 1,
    probSum: Math.abs(HG.reduce((a, b) => a + b, 0) - 1) < 1e-12,
  },
};
if (Object.values(finalAudit.checks).some(v => !v)) fail('审计失败 ' + JSON.stringify(finalAudit.checks));
fs.writeFileSync(path.join(DIR, 'R07_final_audit.json'), JSON.stringify(finalAudit, null, 2));

console.log('groups', G0.length, G1.length, G2.length);
console.log('pathBaseline G1.all', JSON.stringify(pathBaseline.G1.all));
console.log('pathBaseline G2.all', JSON.stringify(pathBaseline.G2.all));
console.log('pathBaseline meanR0', JSON.stringify(pathBaseline.meanR0));
console.log('poolHit M0 G1.all', JSON.stringify(poolHit.M0.G1.all));
console.log('poolHit M0 G2.all', JSON.stringify(poolHit.M0.G2.all));
console.log('poolHit M2 G1.all', JSON.stringify(poolHit.M2.G1.all));
console.log('poolHit M2 G2.all', JSON.stringify(poolHit.M2.G2.all));
console.log('groupComparison M0', JSON.stringify(groupComparison.M0));
console.log('block all', JSON.stringify(blockOut.all));
console.log('structure standardized', JSON.stringify(structureAdjusted.standardized));
