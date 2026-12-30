// R01-A.1 最小技术修补：早晚段时间轴、NPZ校验读取、26128自动判断、独立校验
// 不重新生成九码池、不改结构/路径/搜索范围/筛选规则。
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(DIR, '..', '名额诊断_首轮', 'npy');
const R01_DIR = path.join(DIR, '..', 'R01_平均覆盖对照研究');
const R01A_DIR = path.join(DIR, '..', 'R01-A_研究补正');

function fail(msg) { console.error('FAIL-FAST:', msg); process.exit(1); }

// ---------- NPY 解析 ----------
function parseNpy(file) {
  const buf = fs.readFileSync(path.join(NPY_DIR, file));
  const magic = buf.toString('latin1', 0, 6);
  if (magic !== '\x93NUMPY') fail('bad npy magic ' + file);
  const major = buf[6];
  let headerLen, offset;
  if (major === 1) { headerLen = buf.readUInt16LE(8); offset = 10; }
  else if (major === 2) { headerLen = buf.readUInt32LE(8); offset = 12; }
  else if (major === 3) { headerLen = Number(buf.readBigUInt64LE(8)); offset = 16; }
  else fail('unsupported npy version ' + major);
  const headerStr = buf.toString('utf8', offset, offset + headerLen).replace(/[\s\0]/g, '');
  const descr = /'descr':\s*'([^']+)'/.exec(headerStr)[1];
  const shape = JSON.parse('[' + /'shape':\s*\(([^)]*)\)/.exec(headerStr)[1].split(',').filter(x => x !== '').map(Number).join(',') + ']');
  const data = buf.subarray(offset + headerLen);
  return { descr, shape, data };
}
function typed(descr, data) {
  if (descr === '|u1') return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (descr === '|i1') return new Int8Array(data.buffer, data.byteOffset, data.byteLength);
  if (descr === '<i2') return new Int16Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 2));
  if (descr === '<i4') return new Int32Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 4));
  if (descr === '<i8') return new BigInt64Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 8));
  if (descr === '<f8') return new Float64Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 8));
  fail('unsupported descr ' + descr);
}
function decodeUnicode5(data, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = data.subarray(i * 20, i * 20 + 20);
    let str = '';
    for (let j = 0; j < 20; j += 4) {
      const cp = s.readUInt32LE(j);
      if (cp === 0) continue;
      str += String.fromCodePoint(cp);
    }
    out.push(str);
  }
  return out;
}

const npy = {};
for (const k of ['issue', 'ptr', 'nums', 'role', 'pos', 'band', 'structure', 'path']) {
  const p = parseNpy(k + '.npy');
  npy[k] = k === 'issue' ? decodeUnicode5(p.data, p.shape[0]) : typed(p.descr, p.data);
}
const windows = [];
for (let i = 0; i < npy.issue.length; i++) {
  const a = npy.ptr[i], b = npy.ptr[i + 1];
  const rows = [];
  for (let r = a; r < b; r++) rows.push({ nums: Array.from(npy.nums.subarray(r * 5, r * 5 + 5)), role: Array.from(npy.role.subarray(r * 5, r * 5 + 5)) });
  windows.push({ issue: npy.issue[i], structure: npy.structure[i], path: Array.from(npy.path.subarray(i * 5, i * 5 + 5)), rows });
}

// ---------- 读取 replay / R01 / NPZ校验 ----------
const replayLines = fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim());
const replay = new Map();
for (const line of replayLines) { const r = JSON.parse(line); replay.set(String(r.issue), r); }

const perMap = new Map();
for (const line of fs.readFileSync(path.join(R01_DIR, 'R01_perwindow.jsonl'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const r = JSON.parse(line);
  perMap.set(r.issue, r);
}

let npzRaw = fs.readFileSync(path.join(R01A_DIR, 'R01A_npz_verification.json'), 'utf8');
if (npzRaw.charCodeAt(0) === 0xFEFF) npzRaw = npzRaw.slice(1);
let npzVer;
try { npzVer = JSON.parse(npzRaw); }
catch (e) { fail('R01A_npz_verification.json 读取或解析失败: ' + e.message); }
if (!npzVer.allIdentical || !npzVer.entries || npzVer.entries.length !== 8) fail('NPZ 校验不一致或条目数不为8');

// ---------- 独立校验 ----------
const issuesReplay = replayLines.map(l => String(JSON.parse(l).issue));
const issuesNpy = windows.map(w => w.issue);
if (issuesReplay.length !== 1490 || new Set(issuesReplay).size !== 1490) fail('replay 期号不是1490或存在重复');
if (issuesNpy.length !== 1490 || new Set(issuesNpy).size !== 1490) fail('npy 期号不是1490或存在重复');
if (perMap.size !== 1486) fail('有效窗口数不是1486');

const emptyExpected = ['21046', '22043', '25002', '26147'];
for (const e of emptyExpected) if (perMap.has(e)) fail('空窗被误计入有效窗口: ' + e);

let independentViolations = [];
let fullAgg = { all: { common: 0, onlyM0: 0, onlyM2: 0, m0K: 0, m2K: 0, windows: 0 }, changed: { common: 0, onlyM0: 0, onlyM2: 0, m0K: 0, m2K: 0, windows: 0 }, unchanged: { common: 0, onlyM0: 0, onlyM2: 0, m0K: 0, m2K: 0, windows: 0 } };

for (const w of windows) {
  if (w.rows.length === 0) {
    if (!emptyExpected.includes(w.issue)) fail('出现未预期的空窗: ' + w.issue);
    continue;
  }
  const r = replay.get(w.issue);
  const p = perMap.get(w.issue);
  if (!r || !p) fail('窗口缺少 replay 或 R01 记录: ' + w.issue);
  const repCenter = [...(r.P4.center9 && r.P4.center9.pool || [])].sort((a, b) => a - b);
  const m0 = p.m0Pool.slice().sort((a, b) => a - b);
  const violations = [];
  if (JSON.stringify(m0) !== JSON.stringify(repCenter)) violations.push('M0池与replay center9不一致');
  if (p.structure !== r.P4.structure || p.structure !== w.structure) violations.push('结构不一致');
  if (JSON.stringify(p.path) !== JSON.stringify(r.P4.path || []) || JSON.stringify(p.path) !== JSON.stringify(w.path)) violations.push('路径不一致');
  if (p.candidates !== r.P4.one_size || p.candidates !== w.rows.length) violations.push('候选数不一致');
  const actualSet = new Set(r.actual);
  const hitActual = m0.filter(n => actualSet.has(n)).length;
  if (p.hit0 !== hitActual || p.hit0 !== r.P4.center9.hit) violations.push('实际命中数不一致');
  // 独立计算完整覆盖集合（不用 R01 的 fullFive 公式）
  const s0 = new Set(m0), s2 = new Set(p.m2Pool);
  let common = 0, onlyM0 = 0, onlyM2 = 0, k0 = 0, k2 = 0;
  for (const row of w.rows) {
    let h0 = 0, h2 = 0;
    for (const n of row.nums) { if (s0.has(n)) h0++; if (s2.has(n)) h2++; }
    if (h0 === 5) k0++;
    if (h2 === 5) k2++;
    if (h0 === 5 && h2 === 5) common++;
    else if (h0 === 5) onlyM0++;
    else if (h2 === 5) onlyM2++;
  }
  if (common + onlyM0 !== k0) violations.push('共同+仅M0 != m0.K');
  if (common + onlyM2 !== k2) violations.push('共同+仅M2 != m2.K');
  if (k0 !== p.m0.K || k2 !== p.m2.K || k0 !== k2 || k2 !== p.maxK) violations.push('K恒等关系失败');
  if (p.m0m2Same === false) {
    const f = p.fullFive;
    if (f.common !== common || f.onlyM0 !== onlyM0 || f.onlyM2 !== onlyM2) violations.push('独立fullFive与R01不一致');
  }
  if (violations.length) { independentViolations.push({ issue: w.issue, violations }); continue; }
  const grp = p.m0m2Same ? 'unchanged' : 'changed';
  fullAgg.all.common += common; fullAgg.all.onlyM0 += onlyM0; fullAgg.all.onlyM2 += onlyM2; fullAgg.all.m0K += k0; fullAgg.all.m2K += k2; fullAgg.all.windows++;
  fullAgg[grp].common += common; fullAgg[grp].onlyM0 += onlyM0; fullAgg[grp].onlyM2 += onlyM2; fullAgg[grp].m0K += k0; fullAgg[grp].m2K += k2; fullAgg[grp].windows++;
}
if (independentViolations.length) { console.error(JSON.stringify(independentViolations, null, 2)); fail('独立校验失败，停止'); }

// ---------- 修正后的时间轴 ----------
const timeline = [];
for (const line of replayLines) {
  const r = JSON.parse(line);
  const issue = String(r.issue);
  const num = Number(issue);
  const seg = (num >= 17001 && num <= 21150) ? 'early' : (num >= 22001 && num <= 26147) ? 'late' : null;
  const p = perMap.get(issue);
  timeline.push({ issue, valid: !!p, changed: !!p && !p.m0m2Same, segment: seg, hit0: p ? p.hit0 : null, hit2: p ? p.hit2 : null });
}
const allIdx = timeline.map((_, i) => i);
const earlyIdx = timeline.map((x, i) => x.segment === 'early' ? i : -1).filter(i => i >= 0);
const lateIdx = timeline.map((x, i) => x.segment === 'late' ? i : -1).filter(i => i >= 0);
if (earlyIdx.length !== 741 || lateIdx.length !== 749 || allIdx.length !== 1490) fail('时间轴长度错误');

function mulberry32(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function pct(arr, q) { const s = arr.slice().sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.floor(q * s.length)))] : null; }
function blockBoot(domainIdx, selector, blockLen = 33, B = 10000, seed = 20261227) {
  const n = domainIdx.length, bl = Math.min(blockLen, n);
  const rng = mulberry32(seed);
  const meanD = [], p3D = [], p4D = [], p5D = [], effN = [];
  let failed = 0;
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
const bootstrap = {
  allValid: blockBoot(allIdx, 'valid'),
  earlyValid: blockBoot(earlyIdx, 'valid'),
  lateValid: blockBoot(lateIdx, 'valid'),
  changedWindows: blockBoot(allIdx, 'changed'),
};

// ---------- 第26128期自动判断 ----------
function bandsFromCounts(g) {
  const nums = Array.from({ length: 35 }, (_, i) => i + 1);
  const order = nums.slice().sort((a, b) => ((100 - g[a - 1]) * 100 + a) - ((100 - g[b - 1]) * 100 + b));
  const rank = new Array(35); order.forEach((n, r) => rank[n - 1] = r);
  const band = new Array(35).fill(0);
  for (let n = 0; n < 35; n++) if (rank[n] >= 28) band[n] = 4;
  const mid = []; for (let n = 0; n < 35; n++) if (rank[n] >= 7 && rank[n] < 28) mid.push(n);
  const metric = mid.slice().sort((a, b) => (Math.abs(35 * g[a] - 165) * 100 + (a + 1)) - (Math.abs(35 * g[b] - 165) * 100 + (b + 1)));
  metric.slice(0, 7).forEach(n => band[n] = 2);
  const rest = mid.filter(n => !metric.slice(0, 7).includes(n));
  const restSorted = rest.slice().sort((a, b) => rank[a] - rank[b]);
  restSorted.slice(0, 7).forEach(n => band[n] = 1);
  restSorted.slice(7).forEach(n => band[n] = 3);
  return band;
}
const ACT = [[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
const draws = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'dlt_all.csv'), 'utf8').split(/\r?\n/)) {
  const cols = line.split(',');
  if (!cols.length || cols[0].trim() === '' || cols[0].trim() === '期号') continue;
  draws.push({ issue: cols[0].trim(), nums: cols.slice(2, 7).map(Number).sort((a, b) => a - b) });
}
const idx = draws.findIndex(d => d.issue === '26128');
const win = draws.slice(idx - 33, idx);
const oc = new Array(35).fill(0);
for (const d of win) for (const n of d.nums) oc[n - 1]++;
const ob = bandsFromCounts(oc);
const base = oc.slice(); for (const n of win[0].nums) base[n - 1]--;
const actual = draws[idx].nums;
const g = base.slice(); for (const n of actual) g[n - 1]++;
const nb = bandsFromCounts(g);
const actualPath = actual.map(n => ob[n - 1] * 5 + nb[n - 1]).sort((a, b) => a - b);
const actCount = [0,0,0,0,0,0];
for (const n of actual) actCount[ACT[ob[n - 1]][nb[n - 1]]]++;
const actualCode = `${actCount[1]}${actCount[2]}${actCount[3]}${actCount[4]}${actCount[5]}`;

const r26128 = replay.get('26128'), p26128 = perMap.get('26128');
const m2Set = new Set(p26128.m2Pool);
const m2FullHit = actual.every(n => m2Set.has(n));
const structureMatch = String(p26128.structure) === actualCode;
const pathMatch = JSON.stringify(p26128.path) === JSON.stringify(actualPath);
const actualInChosenPathCandidateSet = r26128.P4.one_hit === 1;
const m2FullHitFromChosenPathInternalCoverage = m2FullHit && actualInChosenPathCandidateSet;
const normalizedCheck = 1776 / 513;
const check26128 = {
  issue: '26128', actualDraw: actual, modelStructure: p26128.structure, actualActionStructure: actualCode,
  modelPath: p26128.path, actualDirectedPath: actualPath,
  m0Pool: p26128.m0Pool, m2Pool: p26128.m2Pool, added: p26128.added, removed: p26128.removed,
  m2FullHit, structureMatch, pathMatch, actualInChosenPathCandidateSet,
  m2FullHitFromChosenPathInternalCoverage,
  crossCheck: { structurePathConsistentWithOneHit: actualInChosenPathCandidateSet ? (structureMatch && pathMatch) : null },
  normalizedExample: { value: normalizedCheck, rounded4: Number(normalizedCheck.toFixed(4)), expectedInReport: 3.4620, matchesReport: Number(normalizedCheck.toFixed(4)) === 3.4620 },
};

// ---------- 修正前后差异 ----------
let r01aOld = null;
try {
  let oldRaw = fs.readFileSync(path.join(R01A_DIR, 'R01A_补正汇总.json'), 'utf8');
  if (oldRaw.charCodeAt(0) === 0xFEFF) oldRaw = oldRaw.slice(1);
  r01aOld = JSON.parse(oldRaw);
} catch (e) { fail('读取 R01A_补正汇总.json 失败: ' + e.message); }
const diffCI = (a, b) => [a[0] - b[0], a[1] - b[1]];
const beforeAfter = {
  earlyMeanDiff: { before: r01aOld.bootstrap.earlyValid.meanDiffCI, after: bootstrap.earlyValid.meanDiffCI, delta: diffCI(bootstrap.earlyValid.meanDiffCI, r01aOld.bootstrap.earlyValid.meanDiffCI) },
  lateMeanDiff: { before: r01aOld.bootstrap.lateValid.meanDiffCI, after: bootstrap.lateValid.meanDiffCI, delta: diffCI(bootstrap.lateValid.meanDiffCI, r01aOld.bootstrap.lateValid.meanDiffCI) },
};

const summary = {
  built: new Date().toISOString(),
  npzVerification: npzVer,
  independentVerification: { windowsChecked: windows.filter(w => w.rows.length).length, violations: independentViolations, emptyWindows: emptyExpected, validWindows: perMap.size },
  fullCoverIndependent: fullAgg,
  bootstrap,
  beforeAfter,
  check26128,
};
fs.writeFileSync(path.join(DIR, 'R01A1_修正汇总.json'), JSON.stringify(summary, null, 2), 'utf8');

console.log('independent violations:', independentViolations.length);
console.log('fullCoverIndependent.all', JSON.stringify(fullAgg.all));
console.log('bootstrap', JSON.stringify(bootstrap, null, 1));
console.log('beforeAfter', JSON.stringify(beforeAfter, null, 1));
console.log('check26128', JSON.stringify(check26128, null, 1));
