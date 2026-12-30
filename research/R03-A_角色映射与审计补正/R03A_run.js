// R03-A 角色映射与审计补正：修复 c3Fives 角色排序错配，重建对齐角色并独立校验
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(DIR, '..', '名额诊断_首轮', 'npy');
const R01 = path.join(DIR, '..', 'R01_平均覆盖对照研究', 'R01_perwindow.jsonl');
const R02 = path.join(DIR, '..', 'R02_动作结构与路径相似度归因研究', 'R02_perwindow.jsonl');
const R02A_MISS = path.join(DIR, '..', 'R02-A_遗漏号码与路径补全诊断', 'R02A_missing_numbers.json');
const R03_DIR = path.join(DIR, '..', 'R03_逐层排除归因研究');

function fail(msg) { console.error('FAIL-FAST:', msg); process.exit(1); }

// ---------- NPY ----------
function parseNpy(file) {
  const buf = fs.readFileSync(path.join(NPY_DIR, file));
  if (buf.toString('latin1', 0, 6) !== '\x93NUMPY') fail('bad magic ' + file);
  const major = buf[6]; let hl, off;
  if (major === 1) { hl = buf.readUInt16LE(8); off = 10; }
  else if (major === 2) { hl = buf.readUInt32LE(8); off = 12; }
  else if (major === 3) { hl = Number(buf.readBigUInt64LE(8)); off = 16; }
  else fail('npy version');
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
  fail('descr ' + d);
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
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) { if (!line.trim()) continue; const r = JSON.parse(line); replayMap.set(String(r.issue), r); }
const draws = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'dlt_all.csv'), 'utf8').split(/\r?\n/)) { const c = line.split(','); if (!c.length || c[0].trim() === '' || c[0].trim() === '期号') continue; draws.push({ issue: c[0].trim(), nums: c.slice(2, 7).map(Number).sort((a, b) => a - b) }); }
const drawIdx = new Map(draws.map((d, i) => [d.issue, i]));
const r02per = new Map();
for (const line of fs.readFileSync(R02, 'utf8').split(/\r?\n/)) { if (!line.trim()) continue; const r = JSON.parse(line); r02per.set(r.issue, r); }
const r02aMiss = JSON.parse(fs.readFileSync(R02A_MISS, 'utf8'));
const r03summary = JSON.parse(fs.readFileSync(path.join(R03_DIR, 'R03_summary.json'), 'utf8'));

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
  let mlen = 0; for (let i = 0; i < 35; i++) if (rank[i] >= 7 && rank[i] < 28) mOrder[mlen++] = i;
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
if (draws[33].issue !== '07034' || draws[1474].issue !== '16154') fail('训练段期号边界错误');
const LIB = new Map(TARGETS.map(k => [k, new Set()]));
const sc0 = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35) };
for (let t = 33; t <= 1474; t++) {
  const wd = draws.slice(t - 33, t);
  const oc = new Array(35).fill(0); for (const d of wd) for (const n of d.nums) oc[n - 1]++;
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
if (records.length !== 47) fail('records!=47');
const dedupRec = new Map();
for (const rec of records) { const k = rec.issue + '|' + rec.pool.join(','); if (!dedupRec.has(k)) dedupRec.set(k, { issue: rec.issue, pool: rec.pool, models: [] }); dedupRec.get(k).models.push(rec.model); }
const actualIssues = [...new Set(records.map(r => r.issue))];
if (actualIssues.length !== 28 || dedupRec.size !== 30) fail('样本数量错误');

// ---------- 重新枚举并保存对齐角色 ----------
const sc = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35) };
const layerDetails = {};
const c3All = new Map(); // issue -> [{nums, rolesByNumber, pathSorted}]
for (const issue of actualIssues) {
  const w = winMap.get(issue);
  const ctx = ctxOf(issue);
  copyArr(sc.g, ctx.oc); computeBands(sc.g, sc); const ob = sc.band.slice();
  const target = w.structure; const lib = LIB.get(target); const specKey = key5(w.path);
  const C = { C1: 0, C2: 0, C3: 0 };
  const U0 = new Set(Array.from({ length: 35 }, (_, i) => i + 1));
  const U1 = new Set(), U2 = new Set(), U3 = new Set();
  const part1 = new Array(35).fill(0), part2 = new Array(35).fill(0), part3 = new Array(35).fill(0);
  const c3 = [];
  for (let a = 0; a < 31; a++) for (let b = a + 1; b < 32; b++) for (let c = b + 1; c < 33; c++) for (let d = c + 1; d < 34; d++) for (let e = d + 1; e < 35; e++) {
    copyArr(sc.g, ctx.base); sc.g[a]++; sc.g[b]++; sc.g[c]++; sc.g[d]++; sc.g[e]++;
    computeBands(sc.g, sc);
    const st = [0,0,0,0,0,0]; const roles = [0,0,0,0,0]; const nums = [a, b, c, d, e];
    for (let i = 0; i < 5; i++) { const n = nums[i]; const o = ob[n], nb = sc.band[n]; st[ACT[o][nb]]++; roles[i] = o * 5 + nb; }
    const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
    if (code !== target) continue;
    C.C1++; for (const n of nums) { U1.add(n + 1); part1[n]++; }
    const pk = key5(roles);
    if (lib.has(pk)) {
      C.C2++; for (const n of nums) { U2.add(n + 1); part2[n]++; }
      if (pk === specKey) {
        C.C3++; for (const n of nums) { U3.add(n + 1); part3[n]++; }
        c3.push({ nums: nums.map(n => n + 1), rolesByNumber: roles.slice(), pathSorted: roles.slice().sort((a, b) => a - b) });
      }
    }
  }
  c3All.set(issue, c3);
  // 校验 C3 集合与冻结 rows 逐组一致（号码与角色逐位置）
  const frozenMap = new Map();
  for (const row of w.rows) frozenMap.set(row.nums.join(','), row.role.join(','));
  const ourMap = new Map();
  for (const f of c3) ourMap.set(f.nums.join(','), f.rolesByNumber.join(','));
  let c3SetOk = c3.length === w.rows.length;
  if (c3SetOk) for (const [k, v] of frozenMap) { if (ourMap.get(k) !== v) { c3SetOk = false; break; } }
  if (!c3SetOk) fail('C3 集合或角色与冻结不一致: ' + issue);
  layerDetails[issue] = {
    issue, U0: [...U0].sort((a, b) => a - b), U1: [...U1].sort((a, b) => a - b), U2: [...U2].sort((a, b) => a - b), U3: [...U3].sort((a, b) => a - b),
    sizes: { U0: U0.size, U1: U1.size, U2: U2.size, U3: U3.size },
    U0minusU1: [...U0].filter(x => !U1.has(x)).sort((a, b) => a - b),
    U1minusU2: [...U1].filter(x => !U2.has(x)).sort((a, b) => a - b),
    U2minusU3: [...U2].filter(x => !U3.has(x)).sort((a, b) => a - b),
    C1: C.C1, C2: C.C2, C3: C.C3,
    part1, part2, part3,
    ratio1: part1.map(x => x / C.C1), ratio2: part2.map(x => x / C.C2), ratio3: part3.map(x => x / C.C3),
    partSumOk: part1.reduce((a, b) => a + b, 0) === C.C1 * 5 && part2.reduce((a, b) => a + b, 0) === C.C2 * 5 && part3.reduce((a, b) => a + b, 0) === C.C3 * 5,
  };
}

// ---------- 排除分类 ----------
function excludeLayer(m, ld) {
  if (!ld.U1.includes(m)) return 'E1';
  if (!ld.U2.includes(m)) return 'E2';
  if (!ld.U3.includes(m)) return 'E3';
  return 'E4';
}
const exclusionRecords = [];
for (const rec of records) {
  const r = replayMap.get(rec.issue);
  const Y = r.actual; const P = new Set(rec.pool);
  const F = Y.filter(n => P.has(n)); const m = Y.filter(n => !P.has(n))[0];
  exclusionRecords.push({ issue: rec.issue, model: rec.model, pool: rec.pool, Y, F, m, layer: excludeLayer(m, layerDetails[rec.issue]) });
}

// ---------- 联动资格与逐期条件概率 ----------
const joint = [];
for (const [key, du] of dedupRec) {
  const r = replayMap.get(du.issue); const Y = r.actual; const P = new Set(du.pool); const F = Y.filter(n => P.has(n));
  const poolOut = []; for (let x = 1; x <= 35; x++) if (!P.has(x)) poolOut.push(x);
  const ctx = ctxOf(du.issue);
  copyArr(sc.g, ctx.oc); computeBands(sc.g, sc); const ob = sc.band.slice();
  const w = winMap.get(du.issue); const target = w.structure; const lib = LIB.get(target); const specKey = key5(w.path);
  for (const x of poolOut) {
    const set = [...F, x].sort((a, b) => a - b);
    copyArr(sc.g, ctx.base); for (const n of set) sc.g[n - 1]++; computeBands(sc.g, sc);
    const st = [0,0,0,0,0,0]; const roles = [];
    for (const n of set) { const o = ob[n - 1], e = sc.band[n - 1]; st[ACT[o][e]]++; roles.push(o * 5 + e); }
    const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
    const pk = key5(roles);
    const J1 = code === target, J2 = J1 && lib.has(pk), J3 = J1 && pk === specKey;
    const item = { issue: du.issue, pool: du.pool, x, set, J1, J2, J3 };
    for (const model of du.models) joint.push({ ...item, model });
  }
}
if (joint.length !== 1222 || new Set(joint.map(j => j.issue + '|' + j.pool.join(',') + '|' + j.x)).size !== 780) fail('补全数量错误');

const perRecord = [];
for (const rec of records) {
  const ld = layerDetails[rec.issue];
  const P = new Set(rec.pool);
  const poolOut = []; for (let x = 1; x <= 35; x++) if (!P.has(x)) poolOut.push(x);
  if (poolOut.length !== 26 || new Set(poolOut).size !== 26) fail('池外不是26个互异号码');
  const E = { E1: [], E2: [], E3: [], E4: [] };
  for (const x of poolOut) E[excludeLayer(x, ld)].push(x);
  const J = { J1: [], J2: [], J3: [] };
  const jj = joint.filter(j => j.issue === rec.issue && j.model === rec.model);
  for (const j of jj) { if (j.J1) J.J1.push(j.x); if (j.J2) J.J2.push(j.x); if (j.J3) J.J3.push(j.x); }
  const eCounts = {}; for (const k of ['E1', 'E2', 'E3', 'E4']) eCounts[k] = E[k].length;
  if (eCounts.E1 + eCounts.E2 + eCounts.E3 + eCounts.E4 !== 26) fail('E层未完全划分26');
  if (!J.J3.every(x => J.J2.includes(x)) || !J.J2.every(x => J.J1.includes(x))) fail('J包含关系失败');
  perRecord.push({
    issue: rec.issue, model: rec.model, pool: rec.pool,
    E: { E1: E.E1, E2: E.E2, E3: E.E3, E4: E.E4, counts: eCounts, prob: { E1: E.E1.length / 26, E2: E.E2.length / 26, E3: E.E3.length / 26, E4: E.E4.length / 26 } },
    J: { J1: J.J1, J2: J.J2, J3: J.J3, counts: { J1: J.J1.length, J2: J.J2.length, J3: J.J3.length }, prob: { J1: J.J1.length / 26, J2: J.J2.length / 26, J3: J.J3.length / 26 } },
  });
}

// ---------- 修正后的 D 案例（10条） ----------
const DRecords = exclusionRecords.filter(r => r.layer === 'E4');
const DCases = [];
for (const rec of DRecords) {
  const issue = rec.issue, w = winMap.get(issue), c3 = c3All.get(issue);
  const r = replayMap.get(issue); const Y = r.actual; const P = new Set(rec.pool); const F = Y.filter(n => P.has(n)); const m = rec.m;
  const ctx = ctxOf(issue);
  copyArr(sc.g, ctx.oc); computeBands(sc.g, sc); const ob = sc.band.slice();
  copyArr(sc.g, ctx.base); for (const n of Y) sc.g[n - 1]++; computeBands(sc.g, sc); const nb = sc.band;
  const actualRole = ob[m - 1] * 5 + nb[m - 1];
  const rolePart = {};
  const rolesCan = new Set();
  for (const f of c3) {
    const idx = f.nums.indexOf(m);
    if (idx >= 0) { const z = f.rolesByNumber[idx]; rolesCan.add(z); rolePart[z] = (rolePart[z] || 0) + 1; }
  }
  const poolSameRole = [];
  for (const p of rec.pool) {
    const ok = c3.some(f => { const idx = f.nums.indexOf(p); return idx >= 0 && f.rolesByNumber[idx] === actualRole; });
    if (ok) poolSameRole.push(p);
  }
  // 实际五码 J1/J2/J3
  const st = [0,0,0,0,0,0]; const rolesActual = [];
  for (const n of Y) { const o = ob[n - 1], e = nb[n - 1]; st[ACT[o][e]]++; rolesActual.push(o * 5 + e); }
  const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
  const target = w.structure; const lib = LIB.get(target); const specKey = key5(w.path);
  const pk = key5(rolesActual);
  const actualY = { J1: code === target, J2: code === target && lib.has(pk), J3: code === target && pk === specKey };
  const rolesWithPart = [...rolesCan].sort((a, b) => a - b).map(z => ({ role: z, participation: rolePart[z] || 0, ratio: (rolePart[z] || 0) / c3.length }));
  DCases.push({
    issue, model: rec.model, pool: rec.pool, actualDraw: Y, hitFour: F, missed: m,
    oldBand: ob[m - 1], newBand: nb[m - 1], actualRole,
    rolesCanAssume: rolesWithPart,
    poolSameRole,
    actualY,
    crossCheck: { r02aRole: (r02aMiss.find(x => x.issue === issue && x.model === rec.model) || {}).role, matchesR02A: (r02aMiss.find(x => x.issue === issue && x.model === rec.model) || {}).role === actualRole },
  });
}
if (DCases.length !== 10) fail('D记录不是10条');

// ---------- 输出与审计 ----------
function sha256(f) { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); }
let npzVer = null;
try { let raw = fs.readFileSync(path.join(DIR, 'R03A_npz_verification.json'), 'utf8'); if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1); npzVer = JSON.parse(raw); } catch (e) { fail('npz verification 读取失败'); }
if (!npzVer.allIdentical || npzVer.entries.length !== 8) fail('npy 与 npz 不一致');

const layerCountMap = recs => { const m = { E1: 0, E2: 0, E3: 0, E4: 0 }; for (const r of recs) m[r.layer]++; return m; };
const ddIM = new Map(); for (const r of exclusionRecords) { const k = r.issue + '|' + r.m; if (!ddIM.has(k)) ddIM.set(k, r); }
const all1222U3 = joint.filter(j => layerDetails[j.issue].U3.includes(j.x)).length;
const all1222U3J3 = joint.filter(j => layerDetails[j.issue].U3.includes(j.x) && j.J3).length;
const dedupSeen = new Set(); let dedup780U3 = 0, dedup780U3J3 = 0;
for (const j of joint) {
  const k = j.issue + '|' + j.pool.join(',') + '|' + j.x;
  if (dedupSeen.has(k)) continue;
  dedupSeen.add(k);
  if (layerDetails[j.issue].U3.includes(j.x)) dedup780U3++;
  if (layerDetails[j.issue].U3.includes(j.x) && j.J3) dedup780U3J3++;
}

const audit = {
  fingerprints: {
    P4_inputs_npz: sha256(path.join(ROOT, 'data', 'review_v8', 'P4_inputs.npz')),
    npy8: Object.fromEntries(npzVer.entries.map(e => [e.name, e.fileSha256])),
    replay_jsonl: sha256(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl')),
    dlt_all_csv: sha256(path.join(ROOT, 'data', 'dlt_all.csv')),
    R01_perwindow_jsonl: sha256(R01),
    R02_perwindow_jsonl: sha256(R02),
    R02A_missing_numbers_json: sha256(R02A_MISS),
  },
  npzVerification: npzVer,
  trainingSegment: { first: draws[33].issue, last: draws[1474].issue, windows: 1474 - 33 + 1, ok: draws[33].issue === '07034' && draws[1474].issue === '16154' && (1474 - 33 + 1) === 1442 },
  sampleCounts: { records: records.length, dedupPeriodPool: dedupRec.size, actualIssues: actualIssues.length, joint: joint.length, jointDedup: new Set(joint.map(j => j.issue + '|' + j.pool.join(',') + '|' + j.x)).size },
  c3SetAndRoleOk: true,
  layerCounts: { all47: layerCountMap(exclusionRecords), M0: layerCountMap(exclusionRecords.filter(r => r.model === 'M0')), M2: layerCountMap(exclusionRecords.filter(r => r.model === 'M2')), dedupIssueMiss28: layerCountMap([...ddIM.values()]) },
  u3J3: {
    all1222: { u3: all1222U3, j3: all1222U3J3, u3NotJ3: all1222U3 - all1222U3J3 },
    dedup780: { u3: dedup780U3, j3: dedup780U3J3, u3NotJ3: dedup780U3 - dedup780U3J3 },
  },
};

// 一致性核验
const consistency = {
  r03LayerCountsAll47: { r03: r03summary.layerCounts.all47, r03a: layerCountMap(exclusionRecords), ok: JSON.stringify(r03summary.layerCounts.all47) === JSON.stringify(layerCountMap(exclusionRecords)) },
  r03DedupIssueMiss28: { r03: r03summary.layerCounts.dedupIssueMiss28, r03a: layerCountMap([...ddIM.values()]), ok: JSON.stringify(r03summary.layerCounts.dedupIssueMiss28) === JSON.stringify(layerCountMap([...ddIM.values()])) },
  u3J3: { r03: { all1222: { u3: 424, j3: 76, u3NotJ3: 348 }, dedup780: { u3: 281, j3: 53, u3NotJ3: 228 } }, r03a: audit.u3J3 },
};

fs.writeFileSync(path.join(DIR, 'R03A_D_cases_corrected.json'), JSON.stringify(DCases, null, 2));
fs.writeFileSync(path.join(DIR, 'R03A_layer_details.json'), JSON.stringify(layerDetails, null, 2));
fs.writeFileSync(path.join(DIR, 'R03A_perrecord_baseline.json'), JSON.stringify(perRecord, null, 2));
fs.writeFileSync(path.join(DIR, 'R03A_audit.json'), JSON.stringify(audit, null, 2));
fs.writeFileSync(path.join(DIR, 'R03A_consistency_check.json'), JSON.stringify(consistency, null, 2));

console.log('D cases', DCases.length, 'layerCounts', JSON.stringify(layerCountMap(exclusionRecords)));
console.log('u3J3', JSON.stringify(audit.u3J3));
console.log('consistency', JSON.stringify(consistency, null, 1));
