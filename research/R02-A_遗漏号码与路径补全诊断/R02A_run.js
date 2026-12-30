// R02-A 遗漏号码与路径补全诊断
// 只做已有高命中记录的归因诊断，不修改模型、不重新生成九码池。
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(DIR, '..', '名额诊断_首轮', 'npy');
const R02 = path.join(DIR, '..', 'R02_动作结构与路径相似度归因研究');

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
const wins = [];
for (let i = 0; i < npy.issue.length; i++) {
  const a = npy.ptr[i], b = npy.ptr[i + 1];
  const rows = [];
  for (let r = a; r < b; r++) rows.push({ nums: Array.from(npy.nums.subarray(r * 5, r * 5 + 5)), role: Array.from(npy.role.subarray(r * 5, r * 5 + 5)) });
  wins.push({ issue: npy.issue[i], structure: npy.structure[i], path: Array.from(npy.path.subarray(i * 5, i * 5 + 5)), pos: Array.from(npy.pos.subarray(i * 35, i * 35 + 35)), band: Array.from(npy.band.subarray(i * 35, i * 35 + 35)), rows });
}
const winMap = new Map(wins.map(w => [w.issue, w]));

const replayMap = new Map();
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue; const r = JSON.parse(line); replayMap.set(String(r.issue), r);
}
const draws = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'dlt_all.csv'), 'utf8').split(/\r?\n/)) {
  const cols = line.split(',');
  if (!cols.length || cols[0].trim() === '' || cols[0].trim() === '期号') continue;
  draws.push({ issue: cols[0].trim(), nums: cols.slice(2, 7).map(Number).sort((a, b) => a - b) });
}
const drawIdx = new Map(draws.map((d, i) => [d.issue, i]));
const r02per = new Map();
for (const line of fs.readFileSync(path.join(R02, 'R02_perwindow.jsonl'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue; const r = JSON.parse(line); r02per.set(r.issue, r);
}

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
  for (let i = 1; i < mlen; i++) { const x = mOrder[i]; let j = i - 1; while (j >= 0 && (Math.abs(35 * g[mOrder[j]] - 165) * 100 + (mOrder[j] + 1)) > (Math.abs(35 * g[x] - 165) * 100 + (x + 1))) { mOrder[j + 1] = mOrder[j]; j--; } mOrder[j + 1] = x; }
  for (let j = 0; j < 7 && j < mlen; j++) band[mOrder[j]] = 2;
  let rlen = 0; for (let j = 7; j < mlen; j++) rOrder[rlen++] = mOrder[j];
  for (let i = 1; i < rlen; i++) { const x = rOrder[i]; let j = i - 1; while (j >= 0 && rank[rOrder[j]] > rank[x]) { rOrder[j + 1] = rOrder[j]; j--; } rOrder[j + 1] = x; }
  for (let j = 0; j < 7 && j < rlen; j++) band[rOrder[j]] = 1;
  for (let j = 7; j < rlen; j++) band[rOrder[j]] = 3;
}
function copyArr(d, s) { for (let i = 0; i < s.length; i++) d[i] = s[i]; }
function targetCounts(w) {
  const st = [0,0,0,0,0,0], pc = new Array(25).fill(0);
  const s = String(w.structure); for (let i = 0; i < 5; i++) st[i + 1] = Number(s[i]);
  for (const r of w.path) pc[r]++;
  return { st, pc };
}
function SL(set, ob, nb, st, pc) {
  const stc = [0,0,0,0,0,0], pcc = new Array(25).fill(0);
  for (const n of set) { const o = ob[n - 1], e = nb[n - 1]; stc[ACT[o][e]]++; pcc[o * 5 + e]++; }
  let S = 0, L = 0;
  for (let a = 1; a <= 5; a++) S += Math.min(stc[a], st[a]);
  for (let r = 0; r < 25; r++) L += Math.min(pcc[r], pc[r]);
  return { S, L };
}

function windowContext(issue) {
  const w = winMap.get(issue);
  const t = drawIdx.get(issue);
  const winDraws = draws.slice(t - 33, t);
  const oc = new Array(35).fill(0);
  for (const d of winDraws) for (const n of d.nums) oc[n - 1]++;
  const base = oc.slice(); for (const n of winDraws[0].nums) base[n - 1]--;
  const actual = draws[t].nums;
  const sc = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35) };
  copyArr(sc.g, oc); computeBands(sc.g, sc); const ob = sc.band.slice();
  copyArr(sc.g, base); for (const n of actual) sc.g[n - 1]++; computeBands(sc.g, sc); const nbActual = sc.band.slice();
  return { w, base, ob, nbActual, actual, oc, sc };
}

function rolesOf(set, ctx) {
  const out = new Map();
  for (const n of set) {
    const o = ctx.ob[n - 1], e = ctx.nbCand[n - 1];
    out.set(n, { oldBand: o, newBand: e, action: ACT[o][e], role: o * 5 + e });
  }
  return out;
}

// ---------- 高命中记录 ----------
const records = [];
for (const [issue, p] of r02per) {
  if (p.m0Hit === 4) records.push({ issue, model: 'M0', pool: p.m0Pool, hit: 4 });
  if (p.m2Hit === 4) records.push({ issue, model: 'M2', pool: p.m2Pool, hit: 4 });
}
const dedup = new Map();
for (const rec of records) {
  const key = rec.issue + '|' + rec.pool.join(',');
  if (!dedup.has(key)) dedup.set(key, { issue: rec.issue, pool: rec.pool, models: [] });
  dedup.get(key).models.push(rec.model);
}
const completion235 = [];
const missingNumbers = [];
const sc = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35) };

for (const [key, du] of dedup) {
  const ctx = windowContext(du.issue);
  const w = ctx.w, { st, pc } = targetCounts(w);
  const Y = ctx.actual;
  const P = new Set(du.pool);
  const F = Y.filter(n => P.has(n));
  const m = Y.filter(n => !P.has(n));
  const B = du.pool.filter(n => !F.includes(n));
  const active = new Set();
  for (const row of w.rows) for (const n of row.nums) active.add(n);
  const actualRoles = rolesOf(Y, { ...ctx, nbCand: ctx.nbActual });
  const completionForThis = [];
  for (const b of B) {
    const set = [...F, b].sort((a, b2) => a - b2);
    copyArr(sc.g, ctx.base); for (const n of set) sc.g[n - 1]++; computeBands(sc.g, sc);
    const nbCand = sc.band.slice();
    const sl = SL(set, ctx.ob, nbCand, st, pc);
    const roles = new Map();
    let actionChanged = 0, roleChanged = 0;
    for (const n of F) {
      const o = ctx.ob[n - 1], e = nbCand[n - 1];
      roles.set(n, { oldBand: o, newBand: e, action: ACT[o][e], role: o * 5 + e });
      if (ACT[o][e] !== actualRoles.get(n).action) actionChanged++;
      if ((o * 5 + e) !== actualRoles.get(n).role) roleChanged++;
    }
    completionForThis.push({ issue: du.issue, pool: du.pool, missed: m[0], added: b, set, S: sl.S, L: sl.L, structureHit: sl.S === 5, pathHit: sl.L === 5, actionChangedInF: actionChanged, roleChangedInF: roleChanged });
  }
  for (const model of du.models) {
    for (const c of completionForThis) completion235.push({ ...c, model });
  }
  // 遗漏号码诊断（每个 model-period 记录一条；同池两模型重复 m 时也分别记录）
  for (const model of du.models) {
    const mm = m[0];
    const arole = actualRoles.get(mm);
    const canAssumeActual = w.rows.some(row => row.nums.some((nn, c) => nn === mm && row.role[c] === arole.role));
    const canAssumeAnyTargetRole = w.rows.some(row => row.nums.some((nn, c) => nn === mm && pc[row.role[c]] > 0));
    const inActive = active.has(mm);
    let category;
    if (!inActive) category = 'A_不具备目标路径参与资格';
    else if (pc[arole.role] > 0 && canAssumeActual) category = 'D_同角色有资格但被九码池排除';
    else if (canAssumeAnyTargetRole) category = 'C_可承担目标路径角色但实际承担其他角色';
    else category = 'B_具备参与资格但未进入九码池';
    const participation = w.rows.reduce((s, row) => s + (row.nums.includes(mm) ? 1 : 0), 0);
    missingNumbers.push({
      issue: du.issue, model, missed: mm,
      freq33: ctx.oc[mm - 1], oldBand: ctx.ob[mm - 1], pos: w.pos[mm - 1],
      newBand: arole.newBand, action: arole.action, role: arole.role,
      inActive, roleInTargetPath: pc[arole.role] > 0, canAssumeActualRole: canAssumeActual,
      participation, participationRatio: participation / w.rows.length,
      category,
    });
  }
}

fs.writeFileSync(path.join(DIR, 'R02A_completion235.json'), JSON.stringify(completion235, null, 2));
fs.writeFileSync(path.join(DIR, 'R02A_missing_numbers.json'), JSON.stringify(missingNumbers, null, 2));

console.log('records', records.length, 'dedup', dedup.size, 'completion235', completion235.length, 'missingNumbers', missingNumbers.length);

// ---------- 角色分布 ----------
function dist(entries, field) {
  const m = new Map();
  for (const e of entries) { const v = e[field]; m.set(v, (m.get(v) || 0) + 1); }
  return Object.fromEntries([...m.entries()].sort((a, b) => (typeof a[0] === 'number' ? a[0] - b[0] : String(a[0]).localeCompare(String(b[0])))));
}
function roleSummary(model) {
  const recs = records.filter(r => r.model === model);
  const allActual = [], hit4 = [], missed = [];
  for (const rec of recs) {
    const ctx = windowContext(rec.issue);
    const P = new Set(rec.pool);
    const Y = ctx.actual;
    for (const n of Y) {
      const o = ctx.ob[n - 1], e = ctx.nbActual[n - 1];
      const item = { num: n, action: ACT[o][e], role: o * 5 + e, oldBand: o, newBand: e, pos: ctx.w.pos[n - 1] };
      allActual.push(item);
      if (P.has(n)) hit4.push(item); else missed.push(item);
    }
  }
  const out = { model, nRecords: recs.length, denominators: { allActual: allActual.length, hit4: hit4.length, missed: missed.length } };
  out.allActual = { action: dist(allActual, 'action'), role: dist(allActual, 'role'), oldBand: dist(allActual, 'oldBand'), newBand: dist(allActual, 'newBand'), pos: dist(allActual, 'pos') };
  out.hit4 = { action: dist(hit4, 'action'), role: dist(hit4, 'role'), oldBand: dist(hit4, 'oldBand'), newBand: dist(hit4, 'newBand'), pos: dist(hit4, 'pos') };
  out.missed = { action: dist(missed, 'action'), role: dist(missed, 'role'), oldBand: dist(missed, 'oldBand'), newBand: dist(missed, 'newBand'), pos: dist(missed, 'pos') };
  return out;
}
const roleSummaryOut = { M0: roleSummary('M0'), M2: roleSummary('M2') };
fs.writeFileSync(path.join(DIR, 'R02A_role_summary.json'), JSON.stringify(roleSummaryOut, null, 2));

console.log('roleSummary done');
