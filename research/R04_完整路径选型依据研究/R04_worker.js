const { parentPort, workerData } = require('worker_threads');

const { draws, libArr, targets } = workerData;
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

const sc = { g: new Array(35), order: new Array(35), rank: new Array(35), band: new Array(35), mOrder: new Array(35), rOrder: new Array(35) };
const out = [];

for (const t of workerData.indices) {
  const wd = draws.slice(t - 33, t);
  const oc = new Array(35).fill(0);
  for (const d of wd) for (const n of d.nums) oc[n - 1]++;
  const base = oc.slice(); for (const n of wd[0].nums) base[n - 1]--;
  const g0 = oc.slice(); computeBands(g0, sc); const ob = sc.band.slice();
  const counts = { 30110: 0, 30020: 0, 20111: 0, 20201: 0 };
  const pathStats = { 30110: new Map(), 30020: new Map(), 20111: new Map(), 20201: new Map() };
  const libSet = {};
  for (const k of targets) libSet[k] = new Set(libArr[k]);
  for (let a = 0; a < 31; a++) for (let b = a + 1; b < 32; b++) for (let c = b + 1; c < 33; c++) for (let d = c + 1; d < 34; d++) for (let e = d + 1; e < 35; e++) {
    for (let i = 0; i < 35; i++) sc.g[i] = base[i];
    sc.g[a]++; sc.g[b]++; sc.g[c]++; sc.g[d]++; sc.g[e]++;
    computeBands(sc.g, sc);
    const st = [0,0,0,0,0,0]; const roles = [0,0,0,0,0]; const nums = [a, b, c, d, e];
    for (let i = 0; i < 5; i++) { const n = nums[i]; const o = ob[n], nb = sc.band[n]; st[ACT[o][nb]]++; roles[i] = o * 5 + nb; }
    const code = Number(`${st[1]}${st[2]}${st[3]}${st[4]}${st[5]}`);
    if (!(code in counts)) continue;
    counts[code]++;
    if (!libSet[code]) continue;
    roles.sort((x, y) => x - y);
    const sig = roles.join(',');
    if (libSet[code].has(sig)) {
      let ps = pathStats[code].get(sig);
      if (!ps) { ps = { count: 0, active: new Set() }; pathStats[code].set(sig, ps); }
      ps.count++;
      for (const n of nums) ps.active.add(n + 1);
    }
  }
  // actual path
  const actual = draws[t].nums;
  const gA = base.slice(); for (const n of actual) gA[n - 1]++;
  computeBands(gA, sc);
  const stA = [0,0,0,0,0,0]; const rolesA = [];
  for (const n of actual) { const o = ob[n - 1], nb = sc.band[n - 1]; stA[ACT[o][nb]]++; rolesA.push(o * 5 + nb); }
  const actualCode = Number(`${stA[1]}${stA[2]}${stA[3]}${stA[4]}${stA[5]}`);
  const actualSig = rolesA.sort((x, y) => x - y).join(',');
  out.push({ t, counts, pathStats: Object.fromEntries(targets.map(k => [k, [...pathStats[k].entries()].map(([sig, ps]) => ({ sig, count: ps.count, active: [...ps.active].sort((a, b) => a - b) }))])), actualCode, actualSig });
}
parentPort.postMessage(out);
