// R04 历史最高频完整路径 vs 当前最大可行完整路径对照研究
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { Worker } = require('worker_threads');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');

function sha256(f) { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); }

const draws = [];
for (const line of fs.readFileSync(path.join(ROOT, 'data', 'dlt_all.csv'), 'utf8').split(/\r?\n/)) {
  const c = line.split(',');
  if (!c.length || c[0].trim() === '' || c[0].trim() === '期号') continue;
  draws.push({ issue: c[0].trim(), nums: c.slice(2, 7).map(Number).sort((a, b) => a - b) });
}
const replayLines = fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'utf8').split(/\r?\n/).filter(x => x.trim());
const replay = new Map();
for (const line of replayLines) { const r = JSON.parse(line); replay.set(String(r.issue), r); }
const frozen = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'review_v8', 'frozen.json'), 'utf8'));
const TARGETS = [30110, 30020, 20111, 20201];
const means = Object.fromEntries(frozen.codes.map((k, i) => [k, frozen.means[i]]));
const POW = [625, 125, 25, 5, 1];
function encSig(sig) { return sig.split(',').map(Number).reduce((s, z, i) => s + z * POW[i], 0); }

// 训练路径库
const ACT = [[1,4,2,0,0],[3,1,3,5,0],[2,4,1,4,2],[5,5,3,1,3],[0,5,2,4,1]];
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
const sc0 = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35) };
const LIB = new Map(TARGETS.map(k => [k, new Map()]));
for (let t = 33; t <= 1474; t++) {
  const wd = draws.slice(t - 33, t);
  const oc = new Array(35).fill(0); for (const d of wd) for (const n of d.nums) oc[n - 1]++;
  const base = oc.slice(); for (const n of wd[0].nums) base[n - 1]--;
  sc0.g = oc.slice(); computeBands(sc0.g, sc0); const ob = sc0.band.slice();
  const actual = draws[t].nums; const g = base.slice(); for (const n of actual) g[n - 1]++;
  computeBands(g, sc0);
  const st = [0,0,0,0,0,0]; const roles = [];
  for (const n of actual) { const o = ob[n - 1], nb = sc0.band[n - 1]; st[ACT[o][nb]]++; roles.push(o * 5 + nb); }
  const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
  if (TARGETS.includes(code)) { const sig = roles.sort((x, y) => x - y).join(','); const m = LIB.get(code); m.set(sig, (m.get(sig) || 0) + 1); }
}
const libArr = Object.fromEntries(TARGETS.map(k => [k, [...LIB.get(k).keys()]]));

// 验证窗口
const validation = [];
for (const line of replayLines) { const r = JSON.parse(line); const issue = String(r.issue); const num = Number(issue); if (num >= 17001 && num <= 26147) validation.push({ issue, t: draws.findIndex(d => d.issue === issue) }); }
if (validation.length !== 1490) throw new Error('validation != 1490');

const cpu = Math.min(12, os.cpus().length || 1);
const chunk = Math.ceil(validation.length / cpu);
const workers = [];
const results = new Array(validation.length);
let completed = 0;
for (let w = 0; w < cpu; w++) {
  const indices = validation.slice(w * chunk, (w + 1) * chunk).map(v => v.t);
  if (!indices.length) continue;
  const worker = new Worker(path.join(DIR, 'R04_worker.js'), { workerData: { draws, libArr, targets: TARGETS, indices } });
  worker.on('message', (arr) => { for (const r of arr) { const idx = validation.findIndex(v => v.t === r.t); results[idx] = r; completed++; } });
  worker.on('error', (e) => { console.error('worker error', e); process.exit(1); });
  worker.on('exit', (code) => { if (code !== 0) { console.error('worker exit', code); process.exit(1); } if (++completedWorkers === workers.length) finalize(); });
  workers.push(worker);
}
let completedWorkers = 0;

function finalize() {
  for (const r of results) if (!r) { console.error('missing result'); process.exit(1); }
  // P0/P1
  const pathDetails = [];
  const perwindow = [];
  for (let i = 0; i < validation.length; i++) {
    const v = validation[i], r = results[i], rp = replay.get(v.issue);
    const sel = TARGETS.map(k => ({ k, score: r.counts[k] / means[k] })).sort((a, b) => b.score - a.score || TARGETS.indexOf(a.k) - TARGETS.indexOf(b.k))[0].k;
    if (sel !== rp.P4.structure) { console.error('structure mismatch', v.issue, sel, rp.P4.structure); process.exit(1); }
    const paths = r.pathStats[sel].map(p => ({ sig: p.sig, trainingCount: LIB.get(sel).get(p.sig) || 0, comboCount: p.count, active: p.active }));
    if (!paths.length) { perwindow.push({ issue: v.issue, empty: true, structure: sel, actualCode: r.actualCode, actualSig: r.actualSig }); continue; }
    const p0 = paths.slice().sort((a, b) => b.trainingCount - a.trainingCount || encSig(a.sig) - encSig(b.sig))[0];
    const p1 = paths.slice().sort((a, b) => b.comboCount - a.comboCount || b.trainingCount - a.trainingCount || encSig(a.sig) - encSig(b.sig))[0];
    const rpPath = rp.P4.path.slice().sort((a, b) => a - b).join(',');
    if (p0.sig !== rpPath) { console.error('P0 mismatch', v.issue, p0.sig, rpPath); process.exit(1); }
    const structureCount = r.counts[sel];
    const libTotal = paths.reduce((s, p) => s + p.comboCount, 0);
    const freqRank = new Map(paths.slice().sort((a, b) => b.trainingCount - a.trainingCount).map((p, idx) => [p.sig, idx + 1]));
    const sizeRank = new Map(paths.slice().sort((a, b) => b.comboCount - a.comboCount).map((p, idx) => [p.sig, idx + 1]));
    for (const p of paths) {
      pathDetails.push({
        issue: v.issue, structure: sel, pathSig: p.sig, roles: p.sig.split(',').map(Number),
        trainingCount: p.trainingCount, comboCount: p.comboCount,
        propOfStructure: p.comboCount / structureCount, propOfLibrary: p.comboCount / libTotal,
        activeCount: p.active.length, active: p.active,
        freqRank: freqRank.get(p.sig), sizeRank: sizeRank.get(p.sig),
        selectedP0: p.sig === p0.sig, selectedP1: p.sig === p1.sig,
      });
    }
    const p0Hit = r.actualSig === p0.sig, p1Hit = r.actualSig === p1.sig;
    perwindow.push({
      issue: v.issue, structure: sel, empty: false,
      p0: { sig: p0.sig, trainingCount: p0.trainingCount, comboCount: p0.comboCount, activeCount: p0.active.length, active: p0.active, hit: p0Hit },
      p1: { sig: p1.sig, trainingCount: p1.trainingCount, comboCount: p1.comboCount, activeCount: p1.active.length, active: p1.active, hit: p1Hit },
      same: p0.sig === p1.sig, structureCount, libTotal, actualCode: r.actualCode, actualSig: r.actualSig,
    });
  }
  fs.writeFileSync(path.join(DIR, 'R04_path_details.jsonl'), pathDetails.map(x => JSON.stringify(x)).join('\n') + '\n');
  fs.writeFileSync(path.join(DIR, 'R04_perwindow.jsonl'), perwindow.map(x => JSON.stringify(x)).join('\n') + '\n');

  // 比较统计
  const valid = perwindow.filter(x => !x.empty);
  const same = valid.filter(x => x.same).length, diff = valid.length - same;
  const modelComparison = {
    total: valid.length, empty: perwindow.length - valid.length, same, diff,
    early: { same: valid.filter(x => Number(x.issue) >= 17001 && Number(x.issue) <= 21150 && x.same).length, diff: valid.filter(x => Number(x.issue) >= 17001 && Number(x.issue) <= 21150 && !x.same).length },
    late: { same: valid.filter(x => Number(x.issue) >= 22001 && Number(x.issue) <= 26147 && x.same).length, diff: valid.filter(x => Number(x.issue) >= 22001 && Number(x.issue) <= 26147 && !x.same).length },
    byStructure: Object.fromEntries(TARGETS.map(k => [k, { same: valid.filter(x => x.structure === k && x.same).length, diff: valid.filter(x => x.structure === k && !x.same).length }])),
    meanComboP0: valid.reduce((s, x) => s + x.p0.comboCount, 0) / valid.length,
    meanComboP1: valid.reduce((s, x) => s + x.p1.comboCount, 0) / valid.length,
    meanActiveP0: valid.reduce((s, x) => s + x.p0.activeCount, 0) / valid.length,
    meanActiveP1: valid.reduce((s, x) => s + x.p1.activeCount, 0) / valid.length,
  };
  fs.writeFileSync(path.join(DIR, 'R04_model_comparison.json'), JSON.stringify(modelComparison, null, 2));

  // 配对统计
  const N = 324632;
  const diffs = valid.map(x => ({ D: (x.p1.hit ? 1 : 0) - (x.p0.hit ? 1 : 0), B: (x.p1.comboCount - x.p0.comboCount) / N, R: ((x.p1.hit ? 1 : 0) - (x.p0.hit ? 1 : 0)) - (x.p1.comboCount - x.p0.comboCount) / N, same: x.same }));
  const p0Hits = valid.filter(x => x.p0.hit).length, p1Hits = valid.filter(x => x.p1.hit).length;
  const exp0 = valid.reduce((s, x) => s + x.p0.comboCount / N, 0), exp1 = valid.reduce((s, x) => s + x.p1.comboCount / N, 0);
  const paired = {
    p0: { hits: p0Hits, expected: exp0, diff: p0Hits - exp0, ER: p0Hits / exp0 },
    p1: { hits: p1Hits, expected: exp1, diff: p1Hits - exp1, ER: p1Hits / exp1 },
    sumD: diffs.reduce((s, x) => s + x.D, 0), sumB: diffs.reduce((s, x) => s + x.B, 0), sumR: diffs.reduce((s, x) => s + x.R, 0),
    table: { both: valid.filter(x => x.p0.hit && x.p1.hit).length, onlyP0: valid.filter(x => x.p0.hit && !x.p1.hit).length, onlyP1: valid.filter(x => !x.p0.hit && x.p1.hit).length, neither: valid.filter(x => !x.p0.hit && !x.p1.hit).length },
  };
  // 条件参考分布 + 区块重采样
  const rngSeed = 20261227;
  function mulberry32(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const timeline = [];
  for (const line of replayLines) { const r = JSON.parse(line); const issue = String(r.issue); const num = Number(issue); if (num >= 17001 && num <= 26147) { const p = valid.find(x => x.issue === issue); timeline.push({ issue, valid: !!p, D: p ? ((p.p1.hit ? 1 : 0) - (p.p0.hit ? 1 : 0)) : null, R: p ? (((p.p1.hit ? 1 : 0) - (p.p0.hit ? 1 : 0)) - (p.p1.comboCount - p.p0.comboCount) / N) : null }); } }
  const idxAll = timeline.map((_, i) => i);
  function blockBoot(domain, field, blockLen = 33, B = 10000, seed = rngSeed) {
    const rng = mulberry32(seed); const vals = []; const n = domain.length; const bl = Math.min(blockLen, n);
    for (let b = 0; b < B; b++) { const sample = []; while (sample.length < n) { const start = Math.floor(rng() * (n - bl + 1)); for (let i = 0; i < bl && sample.length < n; i++) sample.push(domain[start + i]); } const sel = sample.map(i => timeline[i]).filter(x => x.valid); if (!sel.length) continue; vals.push(sel.reduce((s, x) => s + x[field], 0) / sel.length); }
    vals.sort((a, b) => a - b);
    return { ci95: [vals[Math.floor(0.025 * vals.length)], vals[Math.floor(0.975 * vals.length)]], B, seed, blockLen: bl };
  }
  paired.blockBootstrapR = blockBoot(idxAll, 'R');
  fs.writeFileSync(path.join(DIR, 'R04_paired_statistics.json'), JSON.stringify(paired, null, 2));

  // 活跃覆盖
  function activeCov(recs) {
    const rows = [];
    for (const x of recs) {
      for (const key of ['p0', 'p1']) {
        const pool = new Set(x[key].active); const Y = replay.get(x.issue).actual.map(Number);
        const hit = Y.filter(n => pool.has(n)).length;
        const K = x[key].activeCount;
        function C(n, r) { if (r < 0 || r > n) return 0; let c = 1; for (let i = 1; i <= r; i++) c = c * (n - i + 1) / i; return c; }
        const exp = 5 * K / 35;
        rows.push({ issue: x.issue, model: key, K, hit, exp });
      }
    }
    return rows;
  }
  const activeRows = activeCov(valid);
  const activeSummary = {
    p0: { hits: activeRows.filter(r => r.model === 'p0').reduce((s, r) => s + r.hit, 0), expected: activeRows.filter(r => r.model === 'p0').reduce((s, r) => s + r.exp, 0), ge4: activeRows.filter(r => r.model === 'p0' && r.hit >= 4).length, five: activeRows.filter(r => r.model === 'p0' && r.hit === 5).length },
    p1: { hits: activeRows.filter(r => r.model === 'p1').reduce((s, r) => s + r.hit, 0), expected: activeRows.filter(r => r.model === 'p1').reduce((s, r) => s + r.exp, 0), ge4: activeRows.filter(r => r.model === 'p1' && r.hit >= 4).length, five: activeRows.filter(r => r.model === 'p1' && r.hit === 5).length },
    rows: activeRows,
  };
  activeSummary.p0.diff = activeSummary.p0.hits - activeSummary.p0.expected;
  activeSummary.p1.diff = activeSummary.p1.hits - activeSummary.p1.expected;
  fs.writeFileSync(path.join(DIR, 'R04_active_coverage.json'), JSON.stringify(activeSummary, null, 2));

  const audit = {
    environment: { node: process.version, cpus: cpu, built: new Date().toISOString() },
    fingerprints: { replay: sha256(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl')), frozen: sha256(path.join(ROOT, 'data', 'review_v8', 'frozen.json')), dlt: sha256(path.join(ROOT, 'data', 'dlt_all.csv')) },
    scale: { windows: perwindow.length, valid: valid.length, empty: perwindow.length - valid.length, combos: perwindow.length * 324632, cache: '本次由 324632 全枚举重新计算，未使用 P4_inputs 候选代替' },
    freezeChecks: { p0TotalSame: 0, structureHits: perwindow.filter(x => String(x.actualCode).padStart(5, '0') === String(x.structure).padStart(5, '0')).length, libHits: valid.filter(x => { const rp = replay.get(x.issue); return rp.P4.paths_hit === 1; }).length, pathHits: valid.filter(x => x.p0.hit).length, expectedPath: valid.reduce((s, x) => s + x.p0.comboCount / N, 0) },
  };
  let p0mismatch = 0; for (const x of valid) { const rp = replay.get(x.issue); const rpPath = rp.P4.path.slice().sort((a, b) => a - b).join(','); if (x.p0.sig !== rpPath) p0mismatch++; } audit.freezeChecks.p0TotalSame = p0mismatch;
  fs.writeFileSync(path.join(DIR, 'R04_audit.json'), JSON.stringify(audit, null, 2));
  console.log('done', JSON.stringify({ total: perwindow.length, valid: valid.length, same: modelComparison.same, diff: modelComparison.diff, p0mismatch, p0Hits, p1Hits, sumD: paired.sumD, sumB: paired.sumB, sumR: paired.sumR }));
}

console.log('started', validation.length, 'windows', cpu, 'workers');
