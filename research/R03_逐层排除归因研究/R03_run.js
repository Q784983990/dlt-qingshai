// R03 目标结构、完整路径与号码逐层排除归因研究
// 历史诊断，不重新优化九码池、不新增规则。
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(DIR, '..', '名额诊断_首轮', 'npy');
const R01 = path.join(DIR, '..', 'R01_平均覆盖对照研究', 'R01_perwindow.jsonl');
const R02 = path.join(DIR, '..', 'R02_动作结构与路径相似度归因研究', 'R02_perwindow.jsonl');
const R02A_MISS = path.join(DIR, '..', 'R02-A_遗漏号码与路径补全诊断', 'R02A_missing_numbers.json');

// ---------- NPY ----------
function parseNpy(file) {
  const buf = fs.readFileSync(path.join(NPY_DIR, file));
  if (buf.toString('latin1', 0, 6) !== '\x93NUMPY') throw new Error('magic');
  const major = buf[6]; let hl, off;
  if (major === 1) { hl = buf.readUInt16LE(8); off = 10; }
  else if (major === 2) { hl = buf.readUInt32LE(8); off = 12; }
  else if (major === 3) { hl = Number(buf.readBigUInt64LE(8)); off = 16; }
  else throw new Error('npy');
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
    const s = data.subarray(i * 20, i * 20 + 20); let str = '';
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
const winMap = new Map();
for (let i = 0; i < npy.issue.length; i++) {
  const a = npy.ptr[i], b = npy.ptr[i + 1];
  const rows = [];
  for (let r = a; r < b; r++) rows.push({ nums: Array.from(npy.nums.subarray(r * 5, r * 5 + 5)), role: Array.from(npy.role.subarray(r * 5, r * 5 + 5)) });
  winMap.set(npy.issue[i], { issue: npy.issue[i], structure: npy.structure[i], path: Array.from(npy.path.subarray(i * 5, i * 5 + 5)), pos: Array.from(npy.pos.subarray(i * 35, i * 35 + 35)), band: Array.from(npy.band.subarray(i * 35, i * 35 + 35)), rows });
}

const replayMap = new Map();
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue; const r = JSON.parse(line); replayMap.set(String(r.issue), r);
}
const draws = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'dlt_all.csv'), 'utf8').split(/\r?\n/)) {
  const c = line.split(',');
  if (!c.length || c[0].trim() === '' || c[0].trim() === '期号') continue;
  draws.push({ issue: c[0].trim(), nums: c.slice(2, 7).map(Number).sort((a, b) => a - b) });
}
const drawIdx = new Map(draws.map((d, i) => [d.issue, i]));

const r02per = new Map();
for (const line of fs.readFileSync(R02, 'utf8').split(/\r?\n/)) { if (!line.trim()) continue; const r = JSON.parse(line); r02per.set(r.issue, r); }
const r02aMiss = JSON.parse(fs.readFileSync(R02A_MISS, 'utf8'));

// ---------- 引擎 ----------
const ACT = [[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
const TARGETS = [30110, 30020, 20111, 20201];
function computeBands(g, sc) {
  const order = sc.order, rank = sc.rank, band = sc.band, mOrder = sc.mOrder, rOrder = sc.rOrder;
  for (let i = 0; i < 35; i++) order[i] = i;
  order.sort((a, b) => ((100 - g[a]) * 100 + (a + 1)) - ((100 - g[b]) * 100 + (b + 1)));
  for (let r = 0; r < 35; r++) rank[order[r]] = r;
  band.fill(0);
  for (let i = 0; i < 35; i++) if (rank[i] >= 28) band[i] = 4;
  let mlen = 0;
  for (let i = 0; i < 35; i++) if (rank[i] >= 7 && rank[i] < 28) mOrder[mlen++] = i;
  for (let i = 1; i < mlen; i++) { const x = mOrder[i]; let j = i - 1; while (j >= 0 && (Math.abs(35 * g[mOrder[j]] - 165) * 100 + (mOrder[j] + 1)) > (Math.abs(35 * g[x] - 165) * 100 + (x + 1))) { mOrder[j + 1] = mOrder[j]; j--; } mOrder[j + 1] = x; }
  for (let j = 0; j < 7 && j < mlen; j++) band[mOrder[j]] = 2;
  let rlen = 0; for (let j = 7; j < mlen; j++) rOrder[rlen++] = mOrder[j];
  for (let i = 1; i < rlen; i++) { const x = rOrder[i]; let j = i - 1; while (j >= 0 && rank[rOrder[j]] > rank[x]) { rOrder[j + 1] = rOrder[j]; j--; } rOrder[j + 1] = x; }
  for (let j = 0; j < 7 && j < rlen; j++) band[rOrder[j]] = 1;
  for (let j = 7; j < rlen; j++) band[rOrder[j]] = 3;
}
function copyArr(d, s) { for (let i = 0; i < s.length; i++) d[i] = s[i]; }
function key5(roles) { return roles.slice().sort((a, b) => a - b).join(','); }

function ctxOf(issue) {
  const t = drawIdx.get(issue);
  const wd = draws.slice(t - 33, t);
  const oc = new Array(35).fill(0);
  for (const d of wd) for (const n of d.nums) oc[n - 1]++;
  const base = oc.slice(); for (const n of wd[0].nums) base[n - 1]--;
  return { t, oc, base };
}

// ---------- 训练路径库 ----------
const LIB = new Map(TARGETS.map(k => [k, new Set()]));
const sc0 = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35) };
for (let t = 33; t <= 1474; t++) {
  const wd = draws.slice(t - 33, t);
  const oc = new Array(35).fill(0);
  for (const d of wd) for (const n of d.nums) oc[n - 1]++;
  const base = oc.slice(); for (const n of wd[0].nums) base[n - 1]--;
  copyArr(sc0.g, oc); computeBands(sc0.g, sc0); const ob = sc0.band.slice();
  const actual = draws[t].nums;
  copyArr(sc0.g, base); for (const n of actual) sc0.g[n - 1]++; computeBands(sc0.g, sc0); const nb = sc0.band;
  const st = [0,0,0,0,0,0]; const roles = [];
  for (const n of actual) { const o = ob[n - 1], e = nb[n - 1]; st[ACT[o][e]]++; roles.push(o * 5 + e); }
  const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
  if (TARGETS.includes(code)) LIB.get(code).add(key5(roles));
}

// ---------- 样本 ----------
const records = [];
for (const [issue, p] of r02per) {
  if (p.m0Hit === 4) records.push({ issue, model: 'M0', pool: p.m0Pool, hit: 4 });
  if (p.m2Hit === 4) records.push({ issue, model: 'M2', pool: p.m2Pool, hit: 4 });
}
const dedupRec = new Map();
for (const rec of records) {
  const k = rec.issue + '|' + rec.pool.join(',');
  if (!dedupRec.has(k)) dedupRec.set(k, { issue: rec.issue, pool: rec.pool, models: [] });
  dedupRec.get(k).models.push(rec.model);
}
const actualIssues = [...new Set(records.map(r => r.issue))];

// ---------- 逐层集合（全枚举） ----------
const layerSets = {};
const sc = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35) };
const specialD = new Map([['17012', 35], ['17039', 14], ['19067', 8], ['19121', 17], ['24039', 20], ['26128', 34]]);
const specialC3 = new Map();

for (const issue of actualIssues) {
  const w = winMap.get(issue);
  const ctx = ctxOf(issue);
  const { base } = ctx;
  copyArr(sc.g, ctx.oc); computeBands(sc.g, sc); const ob = sc.band.slice();
  const target = w.structure;
  const specKey = key5(w.path);
  const lib = LIB.get(target);
  const C = { C1: 0, C2: 0, C3: 0 };
  const U1 = new Set(), U2 = new Set(), U3 = new Set();
  const part1 = new Array(35).fill(0), part2 = new Array(35).fill(0), part3 = new Array(35).fill(0);
  const c3Keys = new Set();
  const c3Fives = specialD.has(issue) ? [] : null;
  for (let a = 0; a < 31; a++) for (let b = a + 1; b < 32; b++) for (let c = b + 1; c < 33; c++) for (let d = c + 1; d < 34; d++) for (let e = d + 1; e < 35; e++) {
    copyArr(sc.g, base); sc.g[a]++; sc.g[b]++; sc.g[c]++; sc.g[d]++; sc.g[e]++;
    computeBands(sc.g, sc);
    const st = [0,0,0,0,0,0]; const roles = [0,0,0,0,0];
    const nums = [a, b, c, d, e];
    for (let i = 0; i < 5; i++) { const n = nums[i]; const o = ob[n], nb = sc.band[n]; st[ACT[o][nb]]++; roles[i] = o * 5 + nb; }
    const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
    if (code !== target) continue;
    C.C1++;
    for (const n of nums) { U1.add(n + 1); part1[n]++; }
    const pk = key5(roles);
    if (lib.has(pk)) {
      C.C2++;
      for (const n of nums) { U2.add(n + 1); part2[n]++; }
      if (pk === specKey) {
        C.C3++;
        for (const n of nums) { U3.add(n + 1); part3[n]++; }
        c3Keys.add(nums.slice().sort((a, b) => a - b).map(n => n + 1).join(','));
        if (c3Fives) c3Fives.push({ nums: nums.map(n => n + 1), roles: roles.slice().sort((x, y) => x - y) });
      }
    }
  }
  const frozenKeys = new Set(w.rows.map(r => r.nums.slice().sort((a, b) => a - b).join(',')));
  const c3SetEqualsFrozen = c3Keys.size === frozenKeys.size && [...c3Keys].every(k => frozenKeys.has(k));
  layerSets[issue] = {
    issue, structure: target, path: w.path,
    C1: C.C1, C2: C.C2, C3: C.C3,
    U1: [...U1].sort((a, b) => a - b), U2: [...U2].sort((a, b) => a - b), U3: [...U3].sort((a, b) => a - b),
    part1, part2, part3,
    C3_equals_frozen: C.C3 === w.rows.length,
    C3_set_equals_frozen: c3SetEqualsFrozen,
  };
  if (specialD.has(issue)) specialC3.set(issue, c3Fives);
}

// ---------- 排除分类 ----------
function excludeLayer(m, ls, poolSet) {
  if (!ls.U1.includes(m)) return 'E1';
  if (!ls.U2.includes(m)) return 'E2';
  if (!ls.U3.includes(m)) return 'E3';
  return 'E4';
}

const exclusionRecords = [];
for (const rec of records) {
  const r = replayMap.get(rec.issue);
  const Y = r.actual;
  const P = new Set(rec.pool);
  const F = Y.filter(n => P.has(n));
  const m = Y.filter(n => !P.has(n))[0];
  const ls = layerSets[rec.issue];
  const layer = excludeLayer(m, ls, P);
  exclusionRecords.push({ issue: rec.issue, model: rec.model, pool: rec.pool, Y, F, m, layer });
}

// ---------- 联动资格 26 组 ----------
const joint = [];
for (const [key, du] of dedupRec) {
  const r = replayMap.get(du.issue);
  const Y = r.actual;
  const P = new Set(du.pool);
  const F = Y.filter(n => P.has(n));
  const poolOut = [];
  for (let x = 1; x <= 35; x++) if (!P.has(x)) poolOut.push(x);
  const ctx = ctxOf(du.issue);
  copyArr(sc.g, ctx.oc); computeBands(sc.g, sc); const ob = sc.band.slice();
  const w = winMap.get(du.issue);
  const target = w.structure; const lib = LIB.get(target); const specKey = key5(w.path);
  const stt = [0,0,0,0,0,0], pct = new Array(25).fill(0);
  { const s = String(target); for (let i = 0; i < 5; i++) stt[i + 1] = Number(s[i]); for (const z of w.path) pct[z]++; }
  for (const x of poolOut) {
    const set = [...F, x].sort((a, b) => a - b);
    copyArr(sc.g, ctx.base); for (const n of set) sc.g[n - 1]++; computeBands(sc.g, sc);
    const st = [0,0,0,0,0,0]; const roles = []; const detail = [];
    for (const n of set) { const o = ob[n - 1], e = sc.band[n - 1]; st[ACT[o][e]]++; roles.push(o * 5 + e); detail.push({ n, oldBand: o, newBand: e, action: ACT[o][e], role: o * 5 + e }); }
    const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
    const pk = key5(roles);
    let S = 0; for (let a = 1; a <= 5; a++) S += Math.min(st[a], stt[a]);
    const pcc = new Array(25).fill(0); for (const z of roles) pcc[z]++;
    let L = 0; for (let z = 0; z < 25; z++) L += Math.min(pcc[z], w.path.filter(v => v === z).length);
    const J1 = code === target;
    const J2 = J1 && lib.has(pk);
    const J3 = J1 && pk === specKey;
    const item = { issue: du.issue, pool: du.pool, x, set, S, L, structureCode: code, pathRoles: roles.slice().sort((a, b) => a - b), J1, J2, J3, detail };
    for (const model of du.models) joint.push({ ...item, model });
  }
}

// ---------- 条件参考 ----------
const condByRec = new Map();
for (const [key, du] of dedupRec) {
  const ls = layerSets[du.issue];
  const P = new Set(du.pool);
  const poolOut = [];
  for (let x = 1; x <= 35; x++) if (!P.has(x)) poolOut.push(x);
  const eCounts = { E1: 0, E2: 0, E3: 0, E4: 0 };
  for (const x of poolOut) eCounts[excludeLayer(x, ls, P)]++;
  const jj = joint.filter(j => j.issue === du.issue && j.pool.join(',') === du.pool.join(',') && j.model === du.models[0]);
  const jCounts = { J1: jj.filter(j => j.J1).length, J2: jj.filter(j => j.J2).length, J3: jj.filter(j => j.J3).length };
  condByRec.set(key, { pE: { E1: eCounts.E1 / 26, E2: eCounts.E2 / 26, E3: eCounts.E3 / 26, E4: eCounts.E4 / 26 }, pJ: { J1: jCounts.J1 / 26, J2: jCounts.J2 / 26, J3: jCounts.J3 / 26 } });
}

function poissonBinomial(probs) { let dp = [1]; for (const p of probs) { const nd = new Array(dp.length + 1).fill(0); for (let k = 0; k < dp.length; k++) { nd[k] += (1 - p) * dp[k]; nd[k + 1] += p * dp[k]; } dp = nd; } return dp; }
function quantile(dist, q) { let total = dist.reduce((a, b) => a + b, 0), cum = 0; for (let k = 0; k < dist.length; k++) { cum += dist[k]; if (cum / total >= q) return k; } return dist.length - 1; }

function conditionalAgg(model, segment) {
  const recs = records.filter(r => r.model === model).filter(r => segment === 'all' ? true : (Number(r.issue) >= 17001 && Number(r.issue) <= 21150 ? 'early' : 'late') === segment);
  const layerMap = new Map(exclusionRecords.map(r => [r.issue + '|' + r.model, r.layer]));
  const keys = ['E1', 'E2', 'E3', 'E4', 'J1', 'J2', 'J3'];
  const out = { n: recs.length };
  for (const k of keys) {
    const actual = recs.filter(r => {
      if (k.startsWith('E')) return layerMap.get(r.issue + '|' + r.model) === k;
      const j = joint.find(j => j.issue === r.issue && j.model === r.model && j.x === (replayMap.get(r.issue).actual.filter(n => !r.pool.includes(n))[0]));
      return j && j[k];
    }).length;
    const probs = recs.map(r => {
      const ck = r.issue + '|' + r.pool.join(',');
      return k.startsWith('E') ? condByRec.get(ck).pE[k] : condByRec.get(ck).pJ[k];
    });
    const expected = probs.reduce((a, b) => a + b, 0);
    const dp = poissonBinomial(probs);
    out[k] = { actual, expected, diff: actual - expected, ratio: expected > 0 ? actual / expected : null, ci95: [quantile(dp, 0.025), quantile(dp, 0.975)] };
  }
  return out;
}

const conditional = {};
for (const model of ['M0', 'M2']) { conditional[model] = {}; for (const seg of ['all', 'early', 'late']) conditional[model][seg] = conditionalAgg(model, seg); }

// ---------- D 案例 ----------
const DCases = [];
for (const [issue, num] of specialD) {
  const ls = layerSets[issue];
  const c3 = specialC3.get(issue);
  const miss = r02aMiss.find(x => x.issue === issue && x.missed === num);
  const r = replayMap.get(issue);
  const rec = records.find(x => x.issue === issue && !x.pool.includes(num));
  const P = new Set(rec.pool);
  const Y = r.actual;
  const F = Y.filter(n => P.has(n));
  const ctx = ctxOf(issue);
  copyArr(sc.g, ctx.oc); computeBands(sc.g, sc); const ob = sc.band.slice();
  copyArr(sc.g, ctx.base); for (const n of Y) sc.g[n - 1]++; computeBands(sc.g, sc); const nb = sc.band;
  const rolesActual = [];
  const st = [0,0,0,0,0,0];
  for (const n of Y) { const o = ob[n - 1], e = nb[n - 1]; st[ACT[o][e]]++; rolesActual.push(o * 5 + e); }
  const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
  const target = winMap.get(issue).structure;
  const specKey = key5(winMap.get(issue).path);
  const pkActual = key5(rolesActual);
  const lib = LIB.get(target);
  const actualRole = miss.role;
  const rolesCan = new Set();
  let part = 0;
  for (const f of c3) { if (f.nums.includes(num)) { part++; const i = f.nums.indexOf(num); rolesCan.add(f.roles[i]); } }
  const poolSameRole = [];
  for (const p of rec.pool) {
    const ok = c3.some(f => { const i = f.nums.indexOf(p); return i >= 0 && f.roles[i] === actualRole; });
    if (ok) poolSameRole.push(p);
  }
  DCases.push({
    issue, missed: num,
    participation: part, participationRatio: part / c3.length,
    rolesCanAssume: [...rolesCan].sort((a, b) => a - b),
    actualRole,
    actualY: { F, set: Y, J1: code === target, J2: code === target && lib.has(pkActual), J3: code === target && pkActual === specKey },
    poolSameRole,
    layer: excludeLayer(num, ls, P),
  });
}

// ---------- 输出与审计 ----------
function sha256(f) { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); }
const audit = {
  counts: { records: records.length, dedupPeriodPool: dedupRec.size, actualIssues: actualIssues.length, jointRecords: joint.length, jointDedup: new Set(joint.map(j => j.issue + '|' + j.pool.join(',') + '|' + j.x)).size },
  inclusionOk: actualIssues.every(i => layerSets[i].C3 === winMap.get(i).rows.length),
  C3_equals_frozen_ok: actualIssues.every(i => layerSets[i].C3_equals_frozen),
  layerComplete: exclusionRecords.every(r => ['E1', 'E2', 'E3', 'E4'].includes(r.layer)),
  fingerprints: {
    replay_jsonl: sha256(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl')),
    P4_inputs_npz: sha256(path.join(ROOT, 'data', 'review_v8', 'P4_inputs.npz')),
    dlt_all_csv: sha256(path.join(ROOT, 'data', 'dlt_all.csv')),
    R01_perwindow_jsonl: sha256(R01),
    R02_perwindow_jsonl: sha256(R02),
  },
};

fs.writeFileSync(path.join(DIR, 'R03_layer_sets.json'), JSON.stringify(layerSets, null, 2));
fs.writeFileSync(path.join(DIR, 'R03_exclusion_records.json'), JSON.stringify(exclusionRecords, null, 2));
fs.writeFileSync(path.join(DIR, 'R03_joint_completion.json'), JSON.stringify(joint, null, 2));
fs.writeFileSync(path.join(DIR, 'R03_conditional_baseline.json'), JSON.stringify(conditional, null, 2));
fs.writeFileSync(path.join(DIR, 'R03_D_cases.json'), JSON.stringify(DCases, null, 2));
fs.writeFileSync(path.join(DIR, 'R03_audit.json'), JSON.stringify(audit, null, 2));
function layerCountMap(recs) { const m = { E1: 0, E2: 0, E3: 0, E4: 0 }; for (const r of recs) m[r.layer]++; return m; }
const dedupPP = new Map(); for (const r of exclusionRecords) { const k = r.issue + '|' + r.pool.join(','); if (!dedupPP.has(k)) dedupPP.set(k, r); }
const dedupIM = new Map(); for (const r of exclusionRecords) { const k = r.issue + '|' + r.m; if (!dedupIM.has(k)) dedupIM.set(k, r); }
fs.writeFileSync(path.join(DIR, 'R03_summary.json'), JSON.stringify({
  counts: audit.counts,
  layerCounts: { all47: layerCountMap(exclusionRecords), M0: layerCountMap(exclusionRecords.filter(r => r.model === 'M0')), M2: layerCountMap(exclusionRecords.filter(r => r.model === 'M2')), dedupPeriodPool30: layerCountMap([...dedupPP.values()]), dedupIssueMiss28: layerCountMap([...dedupIM.values()]) },
  conditional,
}, null, 2));

console.log('counts', JSON.stringify(audit.counts));
console.log('layerCounts', JSON.stringify((() => { const m = {}; for (const r of exclusionRecords) m[r.layer] = (m[r.layer] || 0) + 1; return m; })()));
console.log('conditional', JSON.stringify(conditional, null, 1));
console.log('inclusionOk', audit.inclusionOk, 'C3frozenOk', audit.C3_equals_frozen_ok);
