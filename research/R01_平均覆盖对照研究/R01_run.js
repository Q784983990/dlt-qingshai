// R01 平均号码覆盖优先 vs 中心位置优先（单变量对照）
// 只读 V8.1 冻结切片与 replay.jsonl；不改原始逻辑、不改搜索范围。
// M0: K最大 -> 中心分最大 -> 字典序最小
// M2: K最大 -> H(整数分子)最大 -> 中心分最大 -> 字典序最小
const fs = require('fs');
const path = require('path');

const OUT = __dirname;
const ROOT = path.join(__dirname, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(__dirname, '..', '名额诊断_首轮', 'npy');

// ---------- 基础读取 ----------
function parseNpy(file) {
  const buf = fs.readFileSync(path.join(NPY_DIR, file));
  const magic = buf.toString('latin1', 0, 6);
  if (magic !== '\x93NUMPY') throw new Error('bad magic ' + file);
  const major = buf[6];
  let headerLen, offset;
  if (major === 1) { headerLen = buf.readUInt16LE(8); offset = 10; }
  else if (major === 2) { headerLen = buf.readUInt32LE(8); offset = 12; }
  else if (major === 3) { headerLen = Number(buf.readBigUInt64LE(8)); offset = 16; }
  else throw new Error('unsupported npy version ' + major);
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
  throw new Error('unsupported descr ' + descr);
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
  if (k === 'issue') npy[k] = decodeUnicode5(p.data, p.shape[0]);
  else npy[k] = typed(p.descr, p.data);
}

function loadWindows() {
  const out = [];
  for (let i = 0; i < npy.issue.length; i++) {
    const a = npy.ptr[i], b = npy.ptr[i + 1];
    const rows = [];
    for (let r = a; r < b; r++) {
      rows.push({
        nums: Array.from(npy.nums.subarray(r * 5, r * 5 + 5)),
        role: Array.from(npy.role.subarray(r * 5, r * 5 + 5)),
      });
    }
    out.push({
      issue: npy.issue[i],
      structure: npy.structure[i],
      path: Array.from(npy.path.subarray(i * 5, i * 5 + 5)),
      pos: Array.from(npy.pos.subarray(i * 35, i * 35 + 35)),
      band: Array.from(npy.band.subarray(i * 35, i * 35 + 35)),
      rows,
    });
  }
  return out;
}
function loadReplay() {
  const map = new Map();
  for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const r = JSON.parse(line);
    const p4 = r.P4 || {};
    map.set(String(r.issue), {
      actual: new Set((r.actual || []).map(Number)),
      center9: new Set((p4.center9 && p4.center9.pool || []).map(Number)),
      plain9: new Set((p4.plain9 && p4.plain9.pool || []).map(Number)),
      cover: p4.cover != null ? p4.cover : null,
      path: p4.path || null,
      structure: p4.structure != null ? p4.structure : null,
      oneSize: p4.one_size != null ? p4.one_size : null,
    });
  }
  return map;
}

const rankValue = pos1 => Math.pow(10, 3 - Math.abs((pos1 - 1) - 3));

// ---------- 组合与比较 ----------
function keyOf(a) { return a.join(','); }
function lexLess(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return a.length < b.length;
}
function* combos(arr, k) {
  const n = arr.length;
  const idx = Array.from({ length: k }, (_, i) => i);
  while (true) {
    yield idx.map(i => arr[i]);
    let i = k - 1;
    while (i >= 0 && idx[i] === n - k + i) i--;
    if (i < 0) return;
    idx[i]++;
    for (let j = i + 1; j < k; j++) idx[j] = idx[j - 1] + 1;
  }
}

function buildSolver(w) {
  const rows0 = w.rows.map(r => r.nums.map(n => n - 1).sort((a, b) => a - b));
  const cand = new Set(rows0.map(r => keyOf(r)));
  const rank = new Array(35);
  for (let n = 0; n < 35; n++) rank[n] = rankValue(w.pos[n]);
  const active = [...new Set(rows0.flat())].sort((a, b) => a - b);
  const memo = new Map();
  function score(s) {
    const k = keyOf(s);
    if (memo.has(k)) return memo.get(k);
    let c = 0;
    for (const t of combos(s, 5)) if (cand.has(keyOf(t))) c++;
    memo.set(k, c);
    return c;
  }
  function better(q, cur) {
    const sq = score(q), sc = score(cur);
    if (sq !== sc) return sq > sc;
    return lexLess(q, cur);
  }
  return { rows0, cand, rank, active, score, better, memo };
}

function optpath(w) {
  const S = buildSolver(w);
  const { active, score } = S;
  if (active.length === 9) {
    const p = [...active].sort((a, b) => a - b);
    return { m: score(p), frontier: [p] };
  }
  if (active.length <= 13) {
    let m = -1, frontier = [];
    for (const s of combos(active, 9)) {
      const sc = score(s);
      if (sc > m) { m = sc; frontier = [s]; }
      else if (sc === m) frontier.push(s);
    }
    return { m, frontier };
  }
  const cc = S.rows0;
  const pval = cc.map(r => r.reduce((a, n) => a + S.rank[n], 0));
  const seeds = new Set();
  for (const x of active) {
    const wh = [];
    for (let i = 0; i < cc.length; i++) if (cc[i].includes(x)) wh.push(i);
    seeds.add(wh[0]);
    let bi = wh[0], bp = pval[wh[0]];
    for (const i of wh) if (pval[i] > bp) { bi = i; bp = pval[i]; }
    seeds.add(bi);
  }
  const visitedSet = new Set();
  for (const j of [...seeds].sort((a, b) => a - b)) {
    let s = [...cc[j]].sort((a, b) => a - b);
    while (s.length < 9) {
      let bestQ = null;
      for (const x of active) {
        if (s.includes(x)) continue;
        const q = [...s, x].sort((a, b) => a - b);
        if (bestQ === null || S.better(q, bestQ)) bestQ = q;
      }
      s = bestQ;
    }
    while (true) {
      const sk = keyOf(s);
      if (visitedSet.has(sk)) break;
      visitedSet.add(sk);
      const others = active.filter(x => !s.includes(x));
      let bestQ = null;
      for (let jj = 0; jj < 9; jj++) {
        for (const x of others) {
          const q = s.slice(); q[jj] = x; q.sort((a, b) => a - b);
          if (bestQ === null || S.better(q, bestQ)) bestQ = q;
        }
      }
      if (S.better(bestQ, s)) s = bestQ;
      else break;
    }
  }
  const visited = [...visitedSet].map(k => k.split(',').map(Number));
  let m = -1;
  for (const p of visited) { const sc = score(p); if (sc > m) m = sc; }
  return { m, frontier: visited.filter(p => score(p) === m) };
}

function centerScore(p, rank) { return p.reduce((a, n) => a + rank[n], 0); }

function pickCenter(frontier, rank) {
  let best = null, bestSc = -Infinity;
  for (const p of frontier) {
    const sc = centerScore(p, rank);
    if (sc > bestSc || (sc === bestSc && (best === null || lexLess(p, best)))) { best = p; bestSc = sc; }
  }
  return best;
}

function pickM2(frontier, rank, part0) {
  // H 整数分子 = Σ_{n in pool} part0[n]
  let best = null, bestH = -Infinity, bestSc = -Infinity;
  for (const p of frontier) {
    const h = p.reduce((a, n) => a + part0[n], 0);
    const sc = centerScore(p, rank);
    if (h > bestH || (h === bestH && (sc > bestSc || (sc === bestSc && (best === null || lexLess(p, best)))))) {
      best = p; bestH = h; bestSc = sc;
    }
  }
  return { pool: best, Hnum: bestH };
}

// ---------- 指标 ----------
function overlapStats(poolSet, rows) {
  const dist = [0, 0, 0, 0, 0, 0];
  let hSum = 0, h3 = 0, h4 = 0, h5 = 0;
  for (const r of rows) {
    let h = 0;
    for (const n of r.nums) if (poolSet.has(n)) h++;
    dist[h]++;
    hSum += h;
    if (h >= 3) h3++;
    if (h >= 4) h4++;
    if (h === 5) h5++;
  }
  return { dist, Hnum: hSum, H3num: h3, H4num: h4, H5num: h5, C: rows.length };
}

function distOf(arr) {
  const d = [0, 0, 0, 0, 0, 0];
  for (const x of arr) d[x]++;
  return d;
}
function mean(a) { return a.reduce((x, y) => x + y, 0) / a.length; }
function pairedStats(oldArr, newArr) {
  const n = oldArr.length;
  const d = oldArr.map((x, i) => newArr[i] - x);
  const md = mean(d);
  const sd = Math.sqrt(d.reduce((s, x) => s + (x - md) ** 2, 0) / (n - 1));
  const se = sd / Math.sqrt(n);
  const changeDist = Array(11).fill(0);
  for (const x of d) changeDist[x + 5]++;
  return { n, delta: md, se, interval95: [md - 1.96 * se, md + 1.96 * se], wins_ties_losses: [d.filter(x => x > 0).length, d.filter(x => x === 0).length, d.filter(x => x < 0).length], changeDist: { '-5': changeDist[0], '-4': changeDist[1], '-3': changeDist[2], '-2': changeDist[3], '-1': changeDist[4], '0': changeDist[5], '1': changeDist[6], '2': changeDist[7], '3': changeDist[8], '4': changeDist[9], '5': changeDist[10] } };
}

function binomPmf(n, k, p = 0.5) {
  let c = 1;
  for (let i = 1; i <= k; i++) c = c * (n - i + 1) / i;
  return c * Math.pow(p, k) * Math.pow(1 - p, n - k);
}
function mcnemarExact(b, c) {
  const n = b + c;
  if (n === 0) return { p: null, note: 'discordant=0，缺乏比较信息' };
  const observed = binomPmf(n, b);
  let p = 0;
  for (let k = 0; k <= n; k++) {
    const prob = binomPmf(n, k);
    if (prob <= observed + 1e-15) p += prob;
  }
  return { p: Math.min(1, p), discordant: n };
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
function blockBootstrap(pairs, blockLen = 33, B = 10000, seed = 20261227) {
  const n = pairs.length;
  blockLen = Math.min(blockLen, n);
  const rng = mulberry32(seed);
  const meanD = [], p3D = [], p4D = [], p5D = [];
  for (let b = 0; b < B; b++) {
    const sample = [];
    while (sample.length < n) {
      const start = Math.floor(rng() * (n - blockLen + 1));
      for (let i = 0; i < blockLen && sample.length < n; i++) sample.push(pairs[start + i]);
    }
    let md = 0, p3 = 0, p4 = 0, p5 = 0;
    for (const p of sample) {
      md += p.new - p.old;
      p3 += (p.new >= 3 ? 1 : 0) - (p.old >= 3 ? 1 : 0);
      p4 += (p.new >= 4 ? 1 : 0) - (p.old >= 4 ? 1 : 0);
      p5 += (p.new === 5 ? 1 : 0) - (p.old === 5 ? 1 : 0);
    }
    meanD.push(md / n); p3D.push(p3 / n); p4D.push(p4 / n); p5D.push(p5 / n);
  }
  const q = arr => { const s = arr.slice().sort((a, b) => a - b); return [s[Math.floor(0.025 * s.length)], s[Math.floor(0.975 * s.length)]]; };
  return { B, seed, blockLen, meanDiffCI: q(meanD), p3DiffCI: q(p3D), p4DiffCI: q(p4D), p5DiffCI: q(p5D) };
}

// ---------- 主流程 ----------
const wins = loadWindows();
const rep = loadReplay();
const roleName = z => ['热', '偏上', '均', '偏下', '冷'][Math.floor(z / 5)] + '→' + ['热', '偏上', '均', '偏下', '冷'][z % 5];
const actionName = z => {
  const old = Math.floor(z / 5), neu = z % 5;
  const m = { 0: { 0: '保持', 1: '退档', 2: '变档' }, 1: { 0: '进档', 1: '保持', 2: '进档', 3: '跨档' }, 2: { 0: '变档', 1: '退档', 2: '保持', 3: '退档', 4: '变档' }, 3: { 0: '跨档', 1: '跨档', 2: '进档', 3: '保持', 4: '进档' }, 4: { 1: '跨档', 2: '变档', 3: '退档', 4: '保持' } };
  return (m[old] && m[old][neu]) || '未定义';
};

const per = [];
const audit = { checks: [], violations: [] };
let mismatch = 0;
const baseline = { totalHits: 0, dist: [0, 0, 0, 0, 0, 0] };

for (const w of wins) {
  if (w.rows.length === 0) {
    per.push({ issue: w.issue, empty: true });
    continue;
  }
  const r = rep.get(w.issue);
  const res = optpath(w);
  const S = buildSolver(w);
  // participation counts (0-based)
  const part0 = new Array(35).fill(0);
  for (const row of S.rows0) for (const n of row) part0[n]++;
  // M0 = center tiebreak
  const m0p = pickCenter(res.frontier, S.rank);
  const m0 = m0p.map(n => n + 1).sort((a, b) => a - b);
  // M2
  const m2res = pickM2(res.frontier, S.rank, part0);
  const m2 = m2res.pool.map(n => n + 1).sort((a, b) => a - b);
  const K = res.m;
  const m0Set = new Set(m0), m2Set = new Set(m2);
  const st0 = overlapStats(m0Set, w.rows), st2 = overlapStats(m2Set, w.rows);
  // 校验 M0 与原 center9 一致
  const repC = [...r.center9].sort((a, b) => a - b);
  const m0ok = keyOf(m0) === keyOf(repC) && K === r.cover;
  if (!m0ok) {
    mismatch++;
    audit.violations.push({ issue: w.issue, type: 'M0_center9_mismatch', m0, repC, K, cover: r.cover });
  }
  const hit0 = m0.filter(n => r.actual.has(n)).length;
  const hit2 = m2.filter(n => r.actual.has(n)).length;
  baseline.totalHits += hit0;
  baseline.dist[hit0]++;
  // 前沿 H 统计
  const hArr = res.frontier.map(p => p.reduce((a, n) => a + part0[n], 0));
  const hMin = Math.min(...hArr), hMax = Math.max(...hArr);
  const hCenter = m0p.reduce((a, n) => a + part0[n], 0);
  const greater = hArr.filter(h => h > hCenter).length;
  const tieCenter = hArr.filter(h => h === hCenter).length;
  const hMaxTies = hArr.filter(h => h === hMax).length;
  const frontier = res.frontier.map(p => p.map(n => n + 1).sort((a, b) => a - b));
  const changed = keyOf(m0) !== keyOf(m2);
  const rec = {
    issue: w.issue,
    segment: (Number(w.issue) >= 17001 && Number(w.issue) <= 21150) ? 'early' : 'late',
    structure: w.structure, path: w.path, candidates: w.rows.length,
    active: S.active.length, maxK: K, frontierDedup: res.frontier.length, exactSearch: S.active.length <= 13,
    hMin, hMax, hRange: hMax - hMin, hMaxTies,
    m0Hnum: hCenter, m0Hrank: greater + 1, m0Hties: tieCenter, m0Hnorm: hArr.length > 1 ? greater / (hArr.length - 1) : 0,
    m0Pool: m0, m2Pool: m2, m0m2Same: !changed,
    added: changed ? m2.filter(n => !m0.includes(n)) : [],
    removed: changed ? m0.filter(n => !m2.includes(n)) : [],
    changedCount: changed ? (m2.filter(n => !m0.includes(n)).length) : 0,
    m0: { K: st0.H5num, Hnum: st0.Hnum, H3num: st0.H3num, H4num: st0.H4num, H5num: st0.H5num, C: st0.C, dist: st0.dist },
    m2: { K: st2.H5num, Hnum: st2.Hnum, H3num: st2.H3num, H4num: st2.H4num, H5num: st2.H5num, C: st2.C, dist: st2.dist },
    hit0, hit2, hitDiff: hit2 - hit0,
  };
  // 逻辑检查
  const checks = {
    structureSame: w.structure === r.structure,
    pathSame: keyOf(w.path) === keyOf(r.path || []),
    candidatesSame: w.rows.length === r.oneSize,
    Ksame: st0.H5num === st2.H5num,
    HnotLower: st2.Hnum >= st0.Hnum,
    H5same: st0.H5num === st2.H5num,
    m0MaxH_implies_same: !(hCenter === hMax && !rec.m0m2Same),
    poolValid: m2.length === 9 && new Set(m2).size === 9 && m2.every(n => n >= 1 && n <= 35),
  };
  const viol = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  if (viol.length) audit.violations.push({ issue: w.issue, type: 'logic_check', viol });
  audit.checks.push({ issue: w.issue, ...checks, ok: viol.length === 0 });
  if (changed) {
    const numRoles = new Map();
    for (const row of w.rows) for (let c = 0; c < 5; c++) {
      if (!numRoles.has(row.nums[c])) numRoles.set(row.nums[c], new Set());
      numRoles.get(row.nums[c]).add(row.role[c]);
    }
    rec.removedDetail = rec.removed.map(n => ({
      num: n,
      roles: [...(numRoles.get(n) || [])].sort((a, b) => a - b).map(z => ({ z, role: roleName(z), action: actionName(z) })),
      band: ['热', '偏上', '均', '偏下', '冷'][w.band[n - 1]],
      pos: w.pos[n - 1],
      participation: w.rows.reduce((s, row) => s + (row.nums.includes(n) ? 1 : 0), 0),
    }));
    rec.addedDetail = rec.added.map(n => ({
      num: n,
      roles: [...(numRoles.get(n) || [])].sort((a, b) => a - b).map(z => ({ z, role: roleName(z), action: actionName(z) })),
      band: ['热', '偏上', '均', '偏下', '冷'][w.band[n - 1]],
      pos: w.pos[n - 1],
      participation: w.rows.reduce((s, row) => s + (row.nums.includes(n) ? 1 : 0), 0),
    }));
    rec.centerScoreChange = centerScore(m2res.pool, S.rank) - centerScore(m0p, S.rank);
    // 完整覆盖五码集合变化
    const full0 = new Set(), full2 = new Set();
    for (const row of w.rows) {
      const k = keyOf(row.nums);
      let h0 = 0, h2 = 0;
      for (const n of row.nums) { if (m0Set.has(n)) h0++; if (m2Set.has(n)) h2++; }
      if (h0 === 5) full0.add(k);
      if (h2 === 5) full2.add(k);
    }
    rec.fullFive = { common: [...full0].filter(k => full2.has(k)).length, onlyM0: [...full0].filter(k => !full2.has(k)).length, onlyM2: [...full2].filter(k => !full0.has(k)).length };
  }
  per.push(rec);
}

// 基准校验
const baseRepro = {
  windows: per.filter(x => !x.empty).length,
  totalHits: baseline.totalHits,
  meanHits: baseline.totalHits / per.filter(x => !x.empty).length,
  dist: baseline.dist,
  ge3: baseline.dist.slice(3).reduce((a, b) => a + b, 0),
  ge4: baseline.dist.slice(4).reduce((a, b) => a + b, 0),
  five: baseline.dist[5],
  mismatchCount: mismatch,
};

// ---------- 汇总 ----------
const valid = per.filter(x => !x.empty);
const changed = valid.filter(x => !x.m0m2Same);

function segArr(pred) { return valid.filter(pred); }
const ranges = {
  all: valid,
  early: segArr(x => x.segment === 'early'),
  late: segArr(x => x.segment === 'late'),
  changed: changed,
  eleven: segArr(x => new Set(['17012', '17039', '18006', '19007', '22062', '22121', '24128', '25054', '25131', '26055', '26093']).has(x.issue)),
};

function evalRange(recs) {
  if (!recs.length) return null;
  const h0 = recs.map(x => x.hit0), h2 = recs.map(x => x.hit2);
  return {
    n: recs.length,
    total0: h0.reduce((a, b) => a + b, 0), total2: h2.reduce((a, b) => a + b, 0),
    mean0: mean(h0), mean2: mean(h2),
    dist0: distOf(h0), dist2: distOf(h2),
    ge3_0: h0.filter(x => x >= 3).length, ge3_2: h2.filter(x => x >= 3).length,
    ge3r0: h0.filter(x => x >= 3).length / recs.length, ge3r2: h2.filter(x => x >= 3).length / recs.length,
    ge4_0: h0.filter(x => x >= 4).length, ge4_2: h2.filter(x => x >= 4).length,
    ge4r0: h0.filter(x => x >= 4).length / recs.length, ge4r2: h2.filter(x => x >= 4).length / recs.length,
    five0: h0.filter(x => x === 5).length, five2: h2.filter(x => x === 5).length,
    paired: pairedStats(h0, h2),
    mcnemar: {
      ge3: mcnemarExact(recs.filter(x => x.hit0 >= 3 && x.hit2 < 3).length, recs.filter(x => x.hit0 < 3 && x.hit2 >= 3).length),
      ge4: mcnemarExact(recs.filter(x => x.hit0 >= 4 && x.hit2 < 4).length, recs.filter(x => x.hit0 < 4 && x.hit2 >= 4).length),
      five: mcnemarExact(recs.filter(x => x.hit0 === 5 && x.hit2 !== 5).length, recs.filter(x => x.hit0 !== 5 && x.hit2 === 5).length),
    },
    table: {
      ge3: { both: recs.filter(x => x.hit0 >= 3 && x.hit2 >= 3).length, onlyM0: recs.filter(x => x.hit0 >= 3 && x.hit2 < 3).length, onlyM2: recs.filter(x => x.hit0 < 3 && x.hit2 >= 3).length, neither: recs.filter(x => x.hit0 < 3 && x.hit2 < 3).length },
      ge4: { both: recs.filter(x => x.hit0 >= 4 && x.hit2 >= 4).length, onlyM0: recs.filter(x => x.hit0 >= 4 && x.hit2 < 4).length, onlyM2: recs.filter(x => x.hit0 < 4 && x.hit2 >= 4).length, neither: recs.filter(x => x.hit0 < 4 && x.hit2 < 4).length },
      five: { both: recs.filter(x => x.hit0 === 5 && x.hit2 === 5).length, onlyM0: recs.filter(x => x.hit0 === 5 && x.hit2 !== 5).length, onlyM2: recs.filter(x => x.hit0 !== 5 && x.hit2 === 5).length, neither: recs.filter(x => x.hit0 !== 5 && x.hit2 !== 5).length },
    },
    bootstrap: blockBootstrap(recs.map(x => ({ old: x.hit0, new: x.hit2 }))),
  };
}

const frontierAgg = {
  singleKPool: valid.filter(x => x.frontierDedup === 1).length,
  multiSameH: valid.filter(x => x.frontierDedup > 1 && x.hRange === 0).length,
  multiDiffH: valid.filter(x => x.frontierDedup > 1 && x.hRange > 0).length,
  m0AlreadyMaxH: valid.filter(x => x.m0Hnum === x.hMax).length,
  m2Changed: changed.length,
  exactSearchWindows: valid.filter(x => x.exactSearch).length,
  localSearchWindows: valid.filter(x => !x.exactSearch).length,
};

function weighted(recs, field0, field2) {
  const w = recs.reduce((s, x) => s + x.m0.C, 0);
  return {
    m0: recs.reduce((s, x) => s + x.m0[field0], 0) / w,
    m2: recs.reduce((s, x) => s + x.m2[field2], 0) / w,
    totalC: w,
  };
}
function equalMean(recs, field0, field2) {
  return {
    m0: mean(recs.map(x => x.m0[field0] / x.m0.C)),
    m2: mean(recs.map(x => x.m2[field2] / x.m2.C)),
  };
}

const theory = {
  all: {
    equalWeight: {
      K: { m0: mean(valid.map(x => x.m0.K)), m2: mean(valid.map(x => x.m2.K)) },
      H: equalMean(valid, 'Hnum', 'Hnum'),
      H3: equalMean(valid, 'H3num', 'H3num'),
      H4: equalMean(valid, 'H4num', 'H4num'),
      H5: equalMean(valid, 'H5num', 'H5num'),
    },
    candidateWeighted: {
      K: { m0: valid.reduce((s, x) => s + x.m0.K, 0) / valid.reduce((s, x) => s + x.m0.C, 0), m2: valid.reduce((s, x) => s + x.m2.K, 0) / valid.reduce((s, x) => s + x.m2.C, 0) },
      H: weighted(valid, 'Hnum', 'Hnum'),
      H3: weighted(valid, 'H3num', 'H3num'),
      H4: weighted(valid, 'H4num', 'H4num'),
      H5: weighted(valid, 'H5num', 'H5num'),
    },
    overlapDist: {
      m0: [0, 1, 2, 3, 4, 5].map(k => valid.reduce((s, x) => s + x.m0.dist[k], 0)),
      m2: [0, 1, 2, 3, 4, 5].map(k => valid.reduce((s, x) => s + x.m2.dist[k], 0)),
    },
    Hchange: { up: valid.filter(x => x.m2.Hnum > x.m0.Hnum).length, equal: valid.filter(x => x.m2.Hnum === x.m0.Hnum).length, down: valid.filter(x => x.m2.Hnum < x.m0.Hnum).length },
    H4change: { up: valid.filter(x => x.m2.H4num > x.m0.H4num).length, equal: valid.filter(x => x.m2.H4num === x.m0.H4num).length, down: valid.filter(x => x.m2.H4num < x.m0.H4num).length },
    fullFiveChange: { common: changed.reduce((s, x) => s + (x.fullFive ? x.fullFive.common : 0), 0), onlyM0: changed.reduce((s, x) => s + (x.fullFive ? x.fullFive.onlyM0 : 0), 0), onlyM2: changed.reduce((s, x) => s + (x.fullFive ? x.fullFive.onlyM2 : 0), 0) },
  },
};

// ---------- 号码/角色分析 ----------
function numRoleAgg(recs, key) {
  const agg = { action: {}, role: {}, band: {}, pos: {} };
  for (const rec of recs) {
    for (const d of rec[key] || []) {
      for (const rr of d.roles) {
        agg.action[rr.action] = (agg.action[rr.action] || 0) + 1;
        agg.role[rr.z] = (agg.role[rr.z] || 0) + 1;
      }
      agg.band[d.band] = (agg.band[d.band] || 0) + 1;
      agg.pos[d.pos] = (agg.pos[d.pos] || 0) + 1;
    }
  }
  return agg;
}

const roleAnalysis = { changedWindows: changed.length };
for (const side of ['removed', 'added']) roleAnalysis[side] = numRoleAgg(changed, side + 'Detail');

const roleDemand = new Map();
for (const rec of changed) {
  const w = wins.find(x => x.issue === rec.issue);
  for (let z = 0; z < 25; z++) {
    let demand = 0, cov0 = 0, cov2 = 0;
    const s0 = new Set(rec.m0Pool), s2 = new Set(rec.m2Pool);
    for (const row of w.rows) for (let c = 0; c < 5; c++) if (row.role[c] === z) {
      demand++;
      if (s0.has(row.nums[c])) cov0++;
      if (s2.has(row.nums[c])) cov2++;
    }
    if (!demand) continue;
    if (!roleDemand.has(z)) roleDemand.set(z, { demand: 0, cov0: 0, cov2: 0, inc: 0, dec: 0 });
    const o = roleDemand.get(z);
    o.demand += demand; o.cov0 += cov0; o.cov2 += cov2;
    if (cov2 > cov0) o.inc += cov2 - cov0;
    if (cov2 < cov0) o.dec += cov0 - cov2;
  }
}
roleAnalysis.byRole = [...roleDemand.entries()].map(([z, o]) => ({
  z, role: roleName(z), action: actionName(z),
  demand: o.demand, cov0: o.cov0, cov2: o.cov2, inc: o.inc, dec: o.dec, net: o.cov2 - o.cov0,
  rate0: o.cov0 / o.demand, rate2: o.cov2 / o.demand,
})).sort((a, b) => a.z - b.z);

// ---------- 随机基准 ----------
function hypergeom(k) {
  function C(n, r) { if (r < 0 || r > n) return 0; let c = 1; for (let i = 1; i <= r; i++) c = c * (n - i + 1) / i; return c; }
  return C(9, k) * C(26, 5 - k) / C(35, 5);
}
const hg = [0, 1, 2, 3, 4, 5].map(k => hypergeom(k));
const randomBaseline = {
  dist: hg.map(x => +x.toFixed(10)),
  mean: hg.reduce((s, p, k) => s + k * p, 0),
  ge3: hg.slice(3).reduce((a, b) => a + b, 0),
  ge4: hg.slice(4).reduce((a, b) => a + b, 0),
  five: hg[5],
};

const summary = {
  meta: {
    built: new Date().toISOString(),
    environment: 'Node.js ' + process.version + '；本机无 Python，以 Node 等价复现 replay.py 的 optpath，并用 P4_inputs.npz + replay.jsonl 只读计算。',
    scope: '17001–26147 共1490窗，有效1486窗，空窗4。实际开奖只用于事后评价，不参与候选池与决胜。',
  },
  baseRepro,
  frontierAgg,
  theory,
  eval: {},
  roleAnalysis,
  randomBaseline,
};
for (const [k, recs] of Object.entries(ranges)) summary.eval[k] = evalRange(recs);

fs.writeFileSync(path.join(OUT, 'R01_perwindow.jsonl'), valid.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(OUT, 'R01_summary.json'), JSON.stringify(summary, null, 2), 'utf8');
fs.writeFileSync(path.join(OUT, 'R01_role_analysis.json'), JSON.stringify(roleAnalysis, null, 2), 'utf8');
fs.writeFileSync(path.join(OUT, 'R01_frontier_analysis.json'), JSON.stringify({ frontierAgg, perWindowFrontier: valid.map(x => ({ issue: x.issue, active: x.active, frontierDedup: x.frontierDedup, maxK: x.maxK, hMin: x.hMin, hMax: x.hMax, hRange: x.hRange, hMaxTies: x.hMaxTies, m0Hnum: x.m0Hnum, m0Hrank: x.m0Hrank, m0Hties: x.m0Hties, m0Hnorm: x.m0Hnorm, m0m2Same: x.m0m2Same, changedCount: x.changedCount })) }, null, 2), 'utf8');
fs.writeFileSync(path.join(OUT, 'R01_audit.json'), JSON.stringify(audit, null, 2), 'utf8');

console.log('baseRepro', JSON.stringify(baseRepro, null, 2));
console.log('frontierAgg', JSON.stringify(frontierAgg, null, 2));
console.log('changed', changed.length);
console.log('theory.Hchange', JSON.stringify(theory.all.Hchange));
console.log('theory.H4change', JSON.stringify(theory.all.H4change));
console.log('theory.overlapDist', JSON.stringify(theory.all.overlapDist));
console.log('eval keys', Object.keys(summary.eval));
for (const k of ['all', 'early', 'late', 'changed', 'eleven']) {
  const e = summary.eval[k];
  if (!e) continue;
  console.log('==', k, 'n', e.n, 'mean0/2', e.mean0.toFixed(4), e.mean2.toFixed(4), 'delta', e.paired.delta.toFixed(4), 'CI', e.paired.interval95.map(x => x.toFixed(4)), 'WTL', e.paired.wins_ties_losses.join('/'));
  console.log('  ge4', e.ge4_0, e.ge4_2, 'five', e.five0, e.five2, 'mcnemar4', e.mcnemar.ge4.p, 'mcnemar5', e.mcnemar.five.p);
}
console.log('roleAnalysis.byRole length', roleAnalysis.byRole.length);
console.log('randomBaseline', JSON.stringify(randomBaseline, null, 2));
