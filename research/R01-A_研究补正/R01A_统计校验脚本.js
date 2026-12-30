// R01-A 研究补正：完整覆盖集合统计、理论结论修正、时间轴区块重采样、第26128期核对
// 只读：R01_perwindow.jsonl、replay.jsonl、dlt_all.csv；不覆盖原文件、不重新生成九码模型。
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const R01 = path.join(DIR, '..', 'R01_平均覆盖对照研究');
const DLT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');

// ---------- 读取 ----------
const perMap = new Map();
for (const line of fs.readFileSync(path.join(R01, 'R01_perwindow.jsonl'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const r = JSON.parse(line);
  perMap.set(r.issue, r);
}

const replayLines = fs.readFileSync(path.join(DLT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim());
const replay = new Map();
for (const line of replayLines) {
  const r = JSON.parse(line);
  replay.set(String(r.issue), r);
}

// ---------- 逐期失败即停止的基准校验 ----------
let baselineMismatch = [];
let baselineTotal = 0;
const baselineDist = [0, 0, 0, 0, 0, 0];
for (const issue of perMap.keys()) {
  const p = perMap.get(issue);
  const r = replay.get(issue);
  const repCenter = [...(r.P4.center9 && r.P4.center9.pool || [])].sort((a, b) => a - b);
  const m0 = p.m0Pool.slice().sort((a, b) => a - b);
  const ok = JSON.stringify(m0) === JSON.stringify(repCenter);
  if (!ok) {
    baselineMismatch.push({ issue, reason: 'M0池与replay center9不一致' });
    console.error('FAIL-FAST 基准不一致，停止：', issue);
    process.exit(1);
  }
  baselineTotal += p.hit0;
  baselineDist[p.hit0]++;
}
const expected = { total: 1995, dist: [284, 597, 442, 138, 25, 0] };
if (baselineTotal !== expected.total || JSON.stringify(baselineDist) !== JSON.stringify(expected.dist)) {
  console.error('FAIL-FAST 累计基准不一致，停止', { baselineTotal, baselineDist, expected });
  process.exit(1);
}

// ---------- 一、完整覆盖集合统计 ----------
function fullFiveOf(issue) {
  const p = perMap.get(issue);
  if (p.m0m2Same) return { common: p.m0.K, onlyM0: 0, onlyM2: 0, m0Total: p.m0.K, m2Total: p.m0.K };
  return {
    common: p.fullFive.common, onlyM0: p.fullFive.onlyM0, onlyM2: p.fullFive.onlyM2,
    m0Total: p.fullFive.common + p.fullFive.onlyM0,
    m2Total: p.fullFive.common + p.fullFive.onlyM2,
  };
}

function groupFull(issues) {
  const acc = { common: 0, onlyM0: 0, onlyM2: 0, m0Total: 0, m2Total: 0, windows: 0, identityViolations: [] };
  for (const issue of issues) {
    const f = fullFiveOf(issue);
    acc.common += f.common; acc.onlyM0 += f.onlyM0; acc.onlyM2 += f.onlyM2;
    acc.m0Total += f.m0Total; acc.m2Total += f.m2Total; acc.windows++;
    if (f.common + f.onlyM0 !== f.m0Total || f.common + f.onlyM2 !== f.m2Total) acc.identityViolations.push(issue);
  }
  return acc;
}

const allIssues = [...perMap.keys()];
const changedIssues = allIssues.filter(i => !perMap.get(i).m0m2Same);
const unchangedIssues = allIssues.filter(i => perMap.get(i).m0m2Same);
const fullCover = {
  all: groupFull(allIssues),
  changed: groupFull(changedIssues),
  unchanged: groupFull(unchangedIssues),
  identityCheck: {
    all_common_plus_onlyM0_equals_m0Total: groupFull(allIssues).common + groupFull(allIssues).onlyM0 === groupFull(allIssues).m0Total,
    all_common_plus_onlyM2_equals_m2Total: groupFull(allIssues).common + groupFull(allIssues).onlyM2 === groupFull(allIssues).m2Total,
    all_m0Total_equals_m2Total: groupFull(allIssues).m0Total === groupFull(allIssues).m2Total,
  },
};

// ---------- 二、H4 下降期次 ----------
const h4Down = allIssues.filter(i => perMap.get(i).m2.H4num < perMap.get(i).m0.H4num)
  .map(i => {
    const p = perMap.get(i);
    return { issue: i, m0H4: p.m0.H4num, m2H4: p.m2.H4num, delta: p.m2.H4num - p.m0.H4num, reason: 'M2 在同 K 前沿内最大化 H（平均覆盖），H4 不参与优化，故个别窗口 H4 可下降' };
  });

// ---------- 三、时间轴上的 33 期连续区块重采样 ----------
const timeline = [];
for (const line of replayLines) {
  const r = JSON.parse(line);
  const issue = String(r.issue);
  const p = perMap.get(issue);
  const valid = !!p;
  const seg = p ? p.segment : null;
  timeline.push({
    issue,
    valid,
    changed: valid && !p.m0m2Same,
    segment: seg,
    hit0: valid ? p.hit0 : null,
    hit2: valid ? p.hit2 : null,
  });
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pct(arr, q) {
  const s = arr.slice().sort((a, b) => a - b);
  if (!s.length) return null;
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * s.length)))];
}

function correctedBlockBootstrap(domainIdx, selector, blockLen = 33, B = 10000, seed = 20261227) {
  const n = domainIdx.length;
  const bl = Math.min(blockLen, n);
  const rng = mulberry32(seed);
  const meanD = [], p3D = [], p4D = [], p5D = [], effN = [];
  let failed = 0;
  const blocksNeeded = Math.ceil(n / bl);
  for (let b = 0; b < B; b++) {
    const sample = [];
    while (sample.length < n) {
      const start = Math.floor(rng() * (n - bl + 1));
      for (let i = 0; i < bl && sample.length < n; i++) sample.push(domainIdx[start + i]);
    }
    let sel = sample.map(i => timeline[i]);
    if (selector === 'valid') sel = sel.filter(x => x.valid);
    else if (selector === 'changed') sel = sel.filter(x => x.changed);
    if (!sel.length) { failed++; continue; }
    let md = 0, p3 = 0, p4 = 0, p5 = 0;
    for (const x of sel) {
      md += x.hit2 - x.hit0;
      p3 += (x.hit2 >= 3 ? 1 : 0) - (x.hit0 >= 3 ? 1 : 0);
      p4 += (x.hit2 >= 4 ? 1 : 0) - (x.hit0 >= 4 ? 1 : 0);
      p5 += (x.hit2 === 5 ? 1 : 0) - (x.hit0 === 5 ? 1 : 0);
    }
    meanD.push(md / sel.length); p3D.push(p3 / sel.length); p4D.push(p4 / sel.length); p5D.push(p5 / sel.length);
    effN.push(sel.length);
  }
  return {
    B, seed, blockLen: bl, failedReps: failed,
    effectiveN: { min: Math.min(...effN), max: Math.max(...effN), mean: effN.reduce((a, b) => a + b, 0) / effN.length },
    meanDiffCI: [pct(meanD, 0.025), pct(meanD, 0.975)],
    p3DiffCI: [pct(p3D, 0.025), pct(p3D, 0.975)],
    p4DiffCI: [pct(p4D, 0.025), pct(p4D, 0.975)],
    p5DiffCI: [pct(p5D, 0.025), pct(p5D, 0.975)],
  };
}

const earlyIdx = timeline.map((x, i) => x.segment === 'early' ? i : -1).filter(i => i >= 0);
const lateIdx = timeline.map((x, i) => x.segment === 'late' ? i : -1).filter(i => i >= 0);
const allIdx = timeline.map((_, i) => i);

const bootstrap = {
  allValid: correctedBlockBootstrap(allIdx, 'valid'),
  earlyValid: correctedBlockBootstrap(earlyIdx, 'valid'),
  lateValid: correctedBlockBootstrap(lateIdx, 'valid'),
  changedWindows: correctedBlockBootstrap(allIdx, 'changed'),
};

// 描述性配对统计（用于对照，不做推断）
function pairedDesc(issues) {
  const arr = issues.map(i => ({ o: perMap.get(i).hit0, n: perMap.get(i).hit2 }));
  const d = arr.map(x => x.n - x.o);
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  return {
    n: arr.length,
    meanDiff: mean(d),
    ge3: { o: arr.filter(x => x.o >= 3).length, n: arr.filter(x => x.n >= 3).length, diff: arr.filter(x => x.n >= 3).length - arr.filter(x => x.o >= 3).length },
    ge4: { o: arr.filter(x => x.o >= 4).length, n: arr.filter(x => x.n >= 4).length, diff: arr.filter(x => x.n >= 4).length - arr.filter(x => x.o >= 4).length },
    five: { o: arr.filter(x => x.o === 5).length, n: arr.filter(x => x.n === 5).length, diff: arr.filter(x => x.n === 5).length - arr.filter(x => x.o === 5).length },
  };
}

const descriptive = {
  allValid: pairedDesc(allIssues),
  earlyValid: pairedDesc(allIssues.filter(i => perMap.get(i).segment === 'early')),
  lateValid: pairedDesc(allIssues.filter(i => perMap.get(i).segment === 'late')),
  changedWindows: pairedDesc(changedIssues),
  eleven: pairedDesc(['17012', '17039', '18006', '19007', '22062', '22121', '24128', '25054', '25131', '26055', '26093'].filter(i => perMap.has(i))),
};

// ---------- 四、第26128期核对 ----------
function bandsFromCounts(g) {
  const nums = Array.from({ length: 35 }, (_, i) => i + 1);
  const order = nums.slice().sort((a, b) => ((100 - g[a - 1]) * 100 + a) - ((100 - g[b - 1]) * 100 + b));
  const rank = new Array(35);
  order.forEach((n, r) => rank[n - 1] = r);
  const band = new Array(35).fill(0);
  for (let n = 0; n < 35; n++) {
    if (rank[n] >= 28) band[n] = 4;
  }
  const mid = [];
  for (let n = 0; n < 35; n++) if (rank[n] >= 7 && rank[n] < 28) mid.push(n);
  const metric = mid.slice().sort((a, b) => (Math.abs(35 * g[a] - 165) * 100 + (a + 1)) - (Math.abs(35 * g[b] - 165) * 100 + (b + 1)));
  metric.slice(0, 7).forEach(n => band[n] = 2);
  const rest = mid.filter(n => !metric.slice(0, 7).includes(n));
  const restSorted = rest.slice().sort((a, b) => rank[a] - rank[b]);
  restSorted.slice(0, 7).forEach(n => band[n] = 1);
  restSorted.slice(7).forEach(n => band[n] = 3);
  return band;
}
const ACT = [
  [1, 4, 2, 0, 0],
  [3, 1, 3, 5, 0],
  [2, 4, 1, 4, 2],
  [5, 5, 3, 1, 3],
  [0, 5, 2, 4, 1],
];

const draws = [];
for (const line of fs.readFileSync(path.join(DLT, 'data', 'dlt_all.csv'), 'utf8').split(/\r?\n/)) {
  const cols = line.split(',');
  if (!cols.length || cols[0].trim() === '' || cols[0].trim() === '期号') continue;
  draws.push({ issue: cols[0].trim(), nums: cols.slice(2, 7).map(x => Number(x)).sort((a, b) => a - b) });
}
const idx26128 = draws.findIndex(d => d.issue === '26128');
const win26128 = draws.slice(idx26128 - 33, idx26128);
const oc = new Array(35).fill(0);
for (const d of win26128) for (const n of d.nums) oc[n - 1]++;
const ob = bandsFromCounts(oc);
const removed = new Set(win26128[0].nums);
const base = oc.slice();
for (const n of removed) base[n - 1]--;
const actualNums = draws[idx26128].nums;
const g = base.slice();
for (const n of actualNums) g[n - 1]++;
const nb = bandsFromCounts(g);
const actualPath = actualNums.map(n => ob[n - 1] * 5 + nb[n - 1]).sort((a, b) => a - b);
const actCount = [0, 0, 0, 0, 0, 0];
for (const n of actualNums) actCount[ACT[ob[n - 1]][nb[n - 1]]]++;
const actualCode = `${actCount[1]}${actCount[2]}${actCount[3]}${actCount[4]}${actCount[5]}`;

const r26128 = replay.get('26128');
const p26128 = perMap.get('26128');
const m0 = p26128.m0Pool, m2 = p26128.m2Pool;
const r26128Check = {
  issue: '26128',
  actualDraw: [...r26128.actual].sort((a, b) => a - b),
  modelStructure: p26128.structure,
  actualActionStructure: actualCode,
  modelPath: p26128.path,
  actualDirectedPath: actualPath,
  m0Pool: m0, m2Pool: m2,
  added: p26128.added, removed: p26128.removed,
  actualInChosenPathCandidateSet: r26128.P4.one_hit === 1,
  actualInTargetStructureCandidateSet: r26128.P4.structure_hit === 1,
  m2FullHit: r26128.actual.every(n => new Set(m2).has(n)),
  m2FullHitFromChosenPathInternalCoverage: false,
  note: '九码池全含5个实际号码是“池含全部5码”，不等于结构/路径完整命中。26128 实际结构 20030 ≠ 选定结构 30020，且 one_hit=0（实际五码不在指定路径候选集合），因此 M2 全中不是来自指定路径内部覆盖。',
  m0Hit: p26128.hit0, m2Hit: p26128.hit2,
};

// ---------- 汇总与写出 ----------
let npzVer = null;
try { npzVer = JSON.parse(fs.readFileSync(path.join(DIR, 'R01A_npz_verification.json'), 'utf8')); } catch (e) {}

const summary = {
  built: new Date().toISOString(),
  fullCover,
  h4Down,
  bootstrap,
  descriptive,
  npzVerification: npzVer,
};
fs.writeFileSync(path.join(DIR, 'R01A_补正汇总.json'), JSON.stringify(summary, null, 2), 'utf8');
fs.writeFileSync(path.join(DIR, 'R01A_第26128期核对.json'), JSON.stringify(r26128Check, null, 2), 'utf8');

console.log('fullCover.all', JSON.stringify(fullCover.all));
console.log('fullCover.changed', JSON.stringify(fullCover.changed));
console.log('fullCover.unchanged', JSON.stringify(fullCover.unchanged));
console.log('h4Down', JSON.stringify(h4Down));
console.log('bootstrap', JSON.stringify(bootstrap, null, 1));
console.log('descriptive', JSON.stringify(descriptive, null, 1));
console.log('r26128Check', JSON.stringify(r26128Check, null, 1));
