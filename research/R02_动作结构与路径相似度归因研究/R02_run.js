// R02 动作结构、完整路径相似度与前区九码实际命中的关联归因研究
// 只读 V8.1 冻结数据与 R01 结果；不重新生成九码池。
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(DIR, '..', '名额诊断_首轮', 'npy');
const R01 = path.join(DIR, '..', 'R01_平均覆盖对照研究', 'R01_perwindow.jsonl');

// ---------- NPY ----------
function parseNpy(file) {
  const buf = fs.readFileSync(path.join(NPY_DIR, file));
  if (buf.toString('latin1', 0, 6) !== '\x93NUMPY') throw new Error('bad magic');
  const major = buf[6];
  let hl, off;
  if (major === 1) { hl = buf.readUInt16LE(8); off = 10; }
  else if (major === 2) { hl = buf.readUInt32LE(8); off = 12; }
  else if (major === 3) { hl = Number(buf.readBigUInt64LE(8)); off = 16; }
  else throw new Error('npy version');
  const hs = buf.toString('utf8', off, off + hl).replace(/[\s\0]/g, '');
  const descr = /'descr':\s*'([^']+)'/.exec(hs)[1];
  const shape = JSON.parse('[' + /'shape':\s*\(([^)]*)\)/.exec(hs)[1].split(',').filter(x => x !== '').map(Number).join(',') + ']');
  return { descr, shape, data: buf.subarray(off + hl) };
}
function typed(d, data) {
  if (d === '|u1') return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (d === '|i1') return new Int8Array(data.buffer, data.byteOffset, data.byteLength);
  if (d === '<i2') return new Int16Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 2));
  if (d === '<i4') return new Int32Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 4));
  if (d === '<i8') return new BigInt64Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 8));
  if (d === '<f8') return new Float64Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 8));
  throw new Error('descr');
}
function decU5(data, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = data.subarray(i * 20, i * 20 + 20);
    let str = '';
    for (let j = 0; j < 20; j += 4) { const cp = s.readUInt32LE(j); if (cp === 0) continue; str += String.fromCodePoint(cp); }
    out.push(str);
  }
  return out;
}
const npy = {};
for (const k of ['issue', 'ptr', 'nums', 'role', 'pos', 'band', 'structure', 'path']) {
  const p = parseNpy(k + '.npy');
  npy[k] = k === 'issue' ? decU5(p.data, p.shape[0]) : typed(p.descr, p.data);
}

function windowsFromNpy() {
  const out = [];
  for (let i = 0; i < npy.issue.length; i++) {
    const a = npy.ptr[i], b = npy.ptr[i + 1];
    const rows = [];
    for (let r = a; r < b; r++) rows.push({ nums: Array.from(npy.nums.subarray(r * 5, r * 5 + 5)), role: Array.from(npy.role.subarray(r * 5, r * 5 + 5)) });
    out.push({ issue: npy.issue[i], structure: npy.structure[i], path: Array.from(npy.path.subarray(i * 5, i * 5 + 5)), pos: Array.from(npy.pos.subarray(i * 35, i * 35 + 35)), band: Array.from(npy.band.subarray(i * 35, i * 35 + 35)), rows });
  }
  return out;
}

// ---------- 数据 ----------
const wins = windowsFromNpy();
const winMap = new Map(wins.map(w => [w.issue, w]));
const replayMap = new Map();
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const r = JSON.parse(line);
  replayMap.set(String(r.issue), r);
}
const perMap = new Map();
for (const line of fs.readFileSync(R01, 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const r = JSON.parse(line);
  perMap.set(r.issue, r);
}
const draws = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'dlt_all.csv'), 'utf8').split(/\r?\n/)) {
  const cols = line.split(',');
  if (!cols.length || cols[0].trim() === '' || cols[0].trim() === '期号') continue;
  draws.push({ issue: cols[0].trim(), nums: cols.slice(2, 7).map(Number).sort((a, b) => a - b) });
}
const drawIdx = new Map(draws.map((d, i) => [d.issue, i]));

// ---------- 引擎 ----------
const ACT = [[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
function computeBands(g, sc) {
  const order = sc.order, rank = sc.rank, band = sc.band, mOrder = sc.mOrder, rOrder = sc.rOrder;
  for (let i = 0; i < 35; i++) order[i] = i;
  order.sort((a, b) => ((100 - g[a]) * 100 + (a + 1)) - ((100 - g[b]) * 100 + (b + 1)));
  for (let r = 0; r < 35; r++) rank[order[r]] = r;
  band.fill(0);
  for (let i = 0; i < 35; i++) if (rank[i] >= 28) band[i] = 4;
  let mlen = 0;
  for (let i = 0; i < 35; i++) if (rank[i] >= 7 && rank[i] < 28) mOrder[mlen++] = i;
  for (let i = 1; i < mlen; i++) {
    const x = mOrder[i]; let j = i - 1;
    while (j >= 0 && (Math.abs(35 * g[mOrder[j]] - 165) * 100 + (mOrder[j] + 1)) > (Math.abs(35 * g[x] - 165) * 100 + (x + 1))) { mOrder[j + 1] = mOrder[j]; j--; }
    mOrder[j + 1] = x;
  }
  for (let j = 0; j < 7 && j < mlen; j++) band[mOrder[j]] = 2;
  let rlen = 0;
  for (let j = 7; j < mlen; j++) rOrder[rlen++] = mOrder[j];
  for (let i = 1; i < rlen; i++) {
    const x = rOrder[i]; let j = i - 1;
    while (j >= 0 && rank[rOrder[j]] > rank[x]) { rOrder[j + 1] = rOrder[j]; j--; }
    rOrder[j + 1] = x;
  }
  for (let j = 0; j < 7 && j < rlen; j++) band[rOrder[j]] = 1;
  for (let j = 7; j < rlen; j++) band[rOrder[j]] = 3;
}

function stAndPathCounts(set, ob, nb, st, pc) {
  st.fill(0); pc.fill(0);
  for (const n of set) {
    const o = ob[n - 1], e = nb[n - 1];
    st[ACT[o][e]]++;
    pc[o * 5 + e]++;
  }
}

function SL(set, ob, nb, targetSt, targetPc, st, pc) {
  stAndPathCounts(set, ob, nb, st, pc);
  let S = 0, L = 0;
  for (let a = 1; a <= 5; a++) S += Math.min(st[a], targetSt[a]);
  for (let r = 0; r < 25; r++) L += Math.min(pc[r], targetPc[r]);
  return { S, L, st: st.slice(), pc: pc.slice() };
}

function targetCounts(w) {
  const st = [0, 0, 0, 0, 0, 0], pc = new Array(25).fill(0);
  const s = String(w.structure);
  for (let i = 0; i < 5; i++) st[i + 1] = Number(s[i]);
  for (const r of w.path) pc[r]++;
  return { st, pc };
}

// ---------- 主循环 ----------
const perwindow = [];
const audit = { violations: [], checked: 0 };
const highHitUnion = [];
const highHitMap = new Map();

const scratch = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35), st: new Array(6).fill(0), pc: new Array(25).fill(0) };
function copyArr(dst, src) { for (let i = 0; i < src.length; i++) dst[i] = src[i]; }

for (const w of wins) {
  if (w.rows.length === 0) continue;
  const t = drawIdx.get(w.issue);
  const winDraws = draws.slice(t - 33, t);
  const oc = new Array(35).fill(0);
  for (const d of winDraws) for (const n of d.nums) oc[n - 1]++;
  copyArr(scratch.g, oc);
  computeBands(oc, scratch);
  const ob = scratch.band.slice();
  if (ob.some((b, i) => b !== w.band[i])) audit.violations.push({ issue: w.issue, type: 'band_mismatch' });
  const base = oc.slice();
  for (const n of winDraws[0].nums) base[n - 1]--;
  const actual = draws[t].nums;
  const g = base.slice();
  for (const n of actual) g[n - 1]++;
  computeBands(g, scratch);
  const nb = scratch.band.slice();
  const { st, pc } = targetCounts(w);
  const sl = SL(actual, ob, nb, st, pc, scratch.st, scratch.pc);
  const actualCode = `${sl.st[1]}${sl.st[2]}${sl.st[3]}${sl.st[4]}${sl.st[5]}`;
  if (actualCode !== String(replayMap.get(w.issue).actual_code)) audit.violations.push({ issue: w.issue, type: 'actual_code_mismatch', got: actualCode, exp: replayMap.get(w.issue).actual_code });
  if (0 > sl.L || sl.L > sl.S || sl.S > 5) audit.violations.push({ issue: w.issue, type: 'SL_order', S: sl.S, L: sl.L });
  const p = perMap.get(w.issue);
  const rec = {
    issue: w.issue,
    segment: Number(w.issue) >= 17001 && Number(w.issue) <= 21150 ? 'early' : 'late',
    structure: w.structure, actualStructure: actualCode,
    path: w.path, actualPath: actual.map(n => ob[n - 1] * 5 + nb[n - 1]).sort((a, b) => a - b),
    S: sl.S, L: sl.L,
    m0Pool: p.m0Pool, m2Pool: p.m2Pool,
    m0Hit: p.hit0, m2Hit: p.hit2,
  };
  perwindow.push(rec);
  audit.checked++;
  if (p.hit0 >= 4 || p.hit2 >= 4) {
    if (!highHitMap.has(w.issue)) {
      const active = new Set();
      for (const row of w.rows) for (const n of row.nums) active.add(n);
      const actualDetail = actual.map(n => {
        const o = ob[n - 1], e = nb[n - 1], z = o * 5 + e;
        const canAssumeRole = w.rows.some(row => row.nums.some((nn, c) => nn === n && row.role[c] === z));
        return { num: n, oldBand: o, newBand: e, action: ACT[o][e], pos: w.pos[n - 1], role: z, inActive: active.has(n), roleInPath: w.path.includes(z), canAssumeRole };
      });
      const hit0 = actual.filter(n => p.m0Pool.includes(n));
      const hit2 = actual.filter(n => p.m2Pool.includes(n));
      const miss0 = actual.filter(n => !p.m0Pool.includes(n));
      const miss2 = actual.filter(n => !p.m2Pool.includes(n));
      highHitMap.set(w.issue, {
        issue: w.issue, actualDraw: actual,
        structure: w.structure, actualStructure: actualCode,
        path: w.path, actualPath: rec.actualPath,
        S: sl.S, L: sl.L,
        m0Pool: p.m0Pool, m2Pool: p.m2Pool,
        m0Hit: p.hit0, m2Hit: p.hit2,
        m0HitNums: hit0, m0MissNums: miss0, m2HitNums: hit2, m2MissNums: miss2,
        actualNumbers: actualDetail,
      });
    }
  }
}
if (audit.violations.length) { fs.writeFileSync(path.join(DIR, 'R02_audit.json'), JSON.stringify(audit, null, 2)); console.error('AUDIT VIOLATIONS', audit.violations.length); process.exit(1); }

// ---------- 池内126与条件基准 ----------
const pool126 = [];
const condBase = [];
const scratch2 = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35), st: new Array(6).fill(0), pc: new Array(25).fill(0) };

for (const w of wins) {
  if (w.rows.length === 0) continue;
  const t = drawIdx.get(w.issue);
  const winDraws = draws.slice(t - 33, t);
  const oc = new Array(35).fill(0);
  for (const d of winDraws) for (const n of d.nums) oc[n - 1]++;
  copyArr(scratch2.g, oc); computeBands(scratch2.g, scratch2); const ob = scratch2.band.slice();
  const base = oc.slice(); for (const n of winDraws[0].nums) base[n - 1]--;
  const { st, pc } = targetCounts(w);
  const p = perMap.get(w.issue);
  const pools = [{ model: 'M0', pool: p.m0Pool, K: p.m0.K }, { model: 'M2', pool: p.m2Pool, K: p.m2.K }];
  const distinct = [];
  const seen = new Set();
  for (const pm of pools) {
    const key = pm.pool.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    distinct.push(pm);
  }
  for (const pm of distinct) {
    const pool = pm.pool;
    const cls = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    const hit5 = { S: [0,0,0,0,0,0], L: [0,0,0,0,0,0] };
    const hit4 = { S: [0,0,0,0,0,0], L: [0,0,0,0,0,0] };
    const fiveCombos = [];
    for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) for (let c = b + 1; c < 9; c++) for (let d = c + 1; d < 9; d++) for (let e = d + 1; e < 9; e++) fiveCombos.push([pool[a], pool[b], pool[c], pool[d], pool[e]]);
    for (const set of fiveCombos) {
      copyArr(scratch2.g, base); for (const n of set) scratch2.g[n - 1]++;
      computeBands(scratch2.g, scratch2);
      const sl = SL(set, ob, scratch2.band, st, pc, scratch2.st, scratch2.pc);
      hit5.S[sl.S]++; hit5.L[sl.L]++;
      if (sl.L === 5) cls.A++;
      else if (sl.S === 5) cls.B++;
      else if (sl.L === 4) cls.C++;
      else if (sl.L === 3) cls.D++;
      else cls.E++;
    }
    for (let a = 0; a < 9; a++) for (let b = a + 1; b < 9; b++) for (let c = b + 1; c < 9; c++) for (let d = c + 1; d < 9; d++) {
      for (let x = 1; x <= 35; x++) {
        if (pool.includes(x)) continue;
        const set = [pool[a], pool[b], pool[c], pool[d], x];
        copyArr(scratch2.g, base); for (const n of set) scratch2.g[n - 1]++;
        computeBands(scratch2.g, scratch2);
        const sl = SL(set, ob, scratch2.band, st, pc, scratch2.st, scratch2.pc);
        hit4.S[sl.S]++; hit4.L[sl.L]++;
      }
    }
    const rec126 = { issue: w.issue, model: pm.model, pool, classes: cls, AequalsK: cls.A === pm.K, K: pm.K, classTotal: cls.A + cls.B + cls.C + cls.D + cls.E };
    pool126.push(rec126);
    condBase.push({ issue: w.issue, model: pm.model, hit5, hit4, atLeast4: { S: hit5.S.map((v, i) => v + hit4.S[i]), L: hit5.L.map((v, i) => v + hit4.L[i]) } });
    if (cls.A !== pm.K) audit.violations.push({ issue: w.issue, type: 'A_class_mismatch', A: cls.A, K: pm.K });
  }
}

fs.writeFileSync(path.join(DIR, 'R02_perwindow.jsonl'), perwindow.map(x => JSON.stringify(x)).join('\n') + '\n');
fs.writeFileSync(path.join(DIR, 'R02_pool126.json'), JSON.stringify(pool126, null, 2));
fs.writeFileSync(path.join(DIR, 'R02_highhit_cases.json'), JSON.stringify([...highHitMap.values()], null, 2));
fs.writeFileSync(path.join(DIR, 'R02_audit.json'), JSON.stringify(audit, null, 2));
fs.writeFileSync(path.join(DIR, 'R02_conditional_baseline.json'), JSON.stringify(condBase, null, 2));

console.log('perwindow', perwindow.length, 'pool126', pool126.length, 'condBase', condBase.length, 'highHitUnion', highHitMap.size, 'violations', audit.violations.length);
