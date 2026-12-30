// R03-A.3 数据完整性补正：在 R03A2 validateAll 基础上增加集合完整性与字段类型检查
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const DIR = __dirname;
const ROOT = path.join(DIR, '..', 'DLT-V8.1-ChatGPT研究交接版');
const NPY_DIR = path.join(DIR, '..', '名额诊断_首轮', 'npy');
const R01 = path.join(DIR, '..', 'R01_平均覆盖对照研究', 'R01_perwindow.jsonl');
const R02 = path.join(DIR, '..', 'R02_动作结构与路径相似度归因研究', 'R02_perwindow.jsonl');
const R02A = path.join(DIR, '..', 'R02-A_遗漏号码与路径补全诊断');
const R03 = path.join(DIR, '..', 'R03_逐层排除归因研究');
const R03A = path.join(DIR, '..', 'R03-A_角色映射与审计补正');
const R03A1 = path.join(DIR, '..', 'R03-A.1_最终技术验收');

function sha256(f) { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); }
function err(code, msg) { const e = new Error(msg); e.code = code; return e; }

function readZipEntries(zipPath) {
  const buf = fs.readFileSync(zipPath);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) { if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; } }
  if (eocd < 0) throw new Error('ZIP EOCD not found');
  const count = buf.readUInt16LE(eocd + 10); let off = buf.readUInt32LE(eocd + 16); const out = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error('bad central dir');
    const method = buf.readUInt16LE(off + 10); const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28); const extraLen = buf.readUInt16LE(off + 30); const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42); const name = buf.toString('utf8', off + 46, off + 46 + nameLen);
    if (buf.readUInt32LE(localOff) !== 0x04034b50) throw new Error('bad local header');
    const lNameLen = buf.readUInt16LE(localOff + 26); const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const comp = buf.subarray(dataStart, dataStart + compSize);
    const raw = method === 8 ? zlib.inflateRawSync(comp) : comp;
    out.push({ name, sha256: crypto.createHash('sha256').update(raw).digest('hex') });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

function parseNpy(file) {
  const buf = fs.readFileSync(path.join(NPY_DIR, file));
  if (buf.toString('latin1', 0, 6) !== '\x93NUMPY') throw new Error('bad npy ' + file);
  const major = buf[6]; let hl, off;
  if (major === 1) { hl = buf.readUInt16LE(8); off = 10; } else if (major === 2) { hl = buf.readUInt32LE(8); off = 12; } else if (major === 3) { hl = Number(buf.readBigUInt64LE(8)); off = 16; } else throw new Error('npy');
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
function decU5(data, n) { const out = []; for (let i = 0; i < n; i++) { const s = data.subarray(i * 20, i * 20 + 20); let str = ''; for (let j = 0; j < 20; j += 4) { const cp = s.readUInt32LE(j); if (cp === 0) continue; str += String.fromCodePoint(cp); } out.push(str); } return out; }
function loadNpy() { const npy = {}; for (const k of ['issue', 'ptr', 'nums', 'role', 'pos', 'band', 'structure', 'path']) { const p = parseNpy(k + '.npy'); npy[k] = k === 'issue' ? decU5(p.data, p.shape[0]) : typed(p.descr, p.data); } return npy; }
function rowsForIssue(npy, issue) { const i = npy.issue.indexOf(issue); if (i < 0) return null; const a = npy.ptr[i], b = npy.ptr[i + 1]; const rows = []; for (let r = a; r < b; r++) rows.push({ nums: Array.from(npy.nums.subarray(r * 5, r * 5 + 5)), role: Array.from(npy.role.subarray(r * 5, r * 5 + 5)) }); return rows; }
function loadMap(file, label) { const m = new Map(); for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(x => x.trim())) { const r = JSON.parse(line); const k = String(r.issue); if (m.has(k)) throw new Error('duplicate key ' + label + ' ' + k); m.set(k, r); } return m; }

function buildData() {
  const npz = path.join(ROOT, 'data', 'review_v8', 'P4_inputs.npz');
  const zipEntries = readZipEntries(npz);
  const npy = loadNpy();
  const npyFiles = ['issue.npy', 'ptr.npy', 'nums.npy', 'role.npy', 'pos.npy', 'band.npy', 'structure.npy', 'path.npy'];
  const npyHashes = Object.fromEntries(npyFiles.map(k => [k, sha256(path.join(NPY_DIR, k))]));
  const zipMap = Object.fromEntries(zipEntries.map(e => [e.name, e.sha256]));
  const npzSha = sha256(npz);
  return {
    filePaths: { npz, npyDir: NPY_DIR, replay: path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), R01, R02, R02A_missing: path.join(R02A, 'R02A_missing_numbers.json'), R03Joint: path.join(R03, 'R03_joint_completion.json'), R03Layer: path.join(R03, 'R03_layer_sets.json'), R03Summary: path.join(R03, 'R03_summary.json'), R03ALayer: path.join(R03A, 'R03A_layer_details.json'), R03APerRecord: path.join(R03A, 'R03A_perrecord_baseline.json'), R03AD: path.join(R03A, 'R03A_D_cases_corrected.json'), R03A1U3: path.join(R03A1, 'R03A1_U3_minus_pool.json') },
    npy, npzVer: { npzSha256: npzSha, entries: zipEntries.map(e => ({ ...e, fileSha256: npyHashes[e.name], identical: e.sha256 === npyHashes[e.name] })), allIdentical: zipEntries.every(e => e.sha256 === npyHashes[e.name]) },
    inputFingerprints: { npz: npzSha, npy: npyHashes },
    replay: loadMap(path.join(ROOT, 'data', 'review_v8', 'replay.jsonl'), 'replay'),
    r01: loadMap(R01, 'r01'), r02: loadMap(R02, 'r02'),
    r02aMiss: JSON.parse(fs.readFileSync(path.join(R02A, 'R02A_missing_numbers.json'), 'utf8')),
    r03Joint: JSON.parse(fs.readFileSync(path.join(R03, 'R03_joint_completion.json'), 'utf8')),
    r03Layer: JSON.parse(fs.readFileSync(path.join(R03, 'R03_layer_sets.json'), 'utf8')),
    r03Summary: JSON.parse(fs.readFileSync(path.join(R03, 'R03_summary.json'), 'utf8')),
    r03aLayer: JSON.parse(fs.readFileSync(path.join(R03A, 'R03A_layer_details.json'), 'utf8')),
    r03aPerRecord: JSON.parse(fs.readFileSync(path.join(R03A, 'R03A_perrecord_baseline.json'), 'utf8')),
    r03aD: JSON.parse(fs.readFileSync(path.join(R03A, 'R03A_D_cases_corrected.json'), 'utf8')),
    r03a1U3: JSON.parse(fs.readFileSync(path.join(R03A1, 'R03A1_U3_minus_pool.json'), 'utf8')),
  };
}

function poissonBinomial(probs) { let dp = [1]; for (const p of probs) { const nd = new Array(dp.length + 1).fill(0); for (let k = 0; k < dp.length; k++) { nd[k] += (1 - p) * dp[k]; nd[k + 1] += p * dp[k]; } dp = nd; } return dp; }
function quantile(dist, q) { let tot = dist.reduce((a, b) => a + b, 0), cum = 0; for (let k = 0; k < dist.length; k++) { cum += dist[k]; if (cum / tot >= q) return k; } return dist.length - 1; }
function segOf(issue) { return (Number(issue) >= 17001 && Number(issue) <= 21150) ? 'early' : 'late'; }
function key(a) { return a.join(','); }

function validateAll(data) {
  const { replay, r01, r02, npy, npzVer, inputFingerprints, filePaths } = data;
  if (!npzVer.allIdentical || npzVer.entries.length !== 8) throw err('ERR_NPZ', 'NPZ 校验失败');
  for (const k of ['issue.npy', 'ptr.npy', 'nums.npy', 'role.npy', 'pos.npy', 'band.npy', 'structure.npy', 'path.npy']) {
    if (sha256(path.join(NPY_DIR, k)) !== inputFingerprints.npy[k]) throw err('ERR_FINGERPRINT', 'npy 指纹不一致 ' + k);
  }
  if (sha256(filePaths.npz) !== inputFingerprints.npz) throw err('ERR_FINGERPRINT', 'npz 指纹不一致');

  // 独立确定 47 条恰好中4记录（不依赖 R02 hit）
  const records = [];
  for (const [issue, r1] of r01) {
    const rr = replay.get(issue); const Y = rr.actual.map(Number); const P = new Set(r1.m0Pool);
    const F0 = Y.filter(n => P.has(n)); if (F0.length === 4) records.push({ issue, model: 'M0', pool: r1.m0Pool.slice().sort((a, b) => a - b), Y, F: F0, m: Y.filter(n => !P.has(n))[0] });
    const P2 = new Set(r1.m2Pool); const F2 = Y.filter(n => P2.has(n)); if (F2.length === 4) records.push({ issue, model: 'M2', pool: r1.m2Pool.slice().sort((a, b) => a - b), Y, F: F2, m: Y.filter(n => !P2.has(n))[0] });
  }
  if (records.length !== 47) throw err('ERR_COUNT', '模型期不是47');
  const issueSet = new Set(records.map(r => r.issue)); const poolSet = new Set(records.map(r => r.issue + '|' + key(r.pool)));
  if (issueSet.size !== 28 || poolSet.size !== 30) throw err('ERR_COUNT', '28/30数量错误');
  for (const [issue, r2] of r02) {
    const hits = records.filter(r => r.issue === issue).map(r => r.model);
    if (r2.m0Hit === 4 && !hits.includes('M0')) throw err('ERR_COUNT', 'R02 有 M0 但独立未得到 ' + issue);
    if (r2.m2Hit === 4 && !hits.includes('M2')) throw err('ERR_COUNT', 'R02 有 M2 但独立未得到 ' + issue);
  }

  // D 记录完整性
  const expectedD = records.filter(r => data.r03aLayer[r.issue].U3.includes(r.m)).map(r => ({ issue: r.issue, model: r.model, missed: r.m }));
  if (expectedD.length !== 10 || new Set(expectedD.map(r => r.issue)).size !== 6) throw err('ERR_D_COUNT', 'D 记录数量/期次错误');
  const dKeys = new Set();
  for (const d of data.r03aD) { const k = `${d.issue}|${d.model}|${d.missed}`; if (dKeys.has(k)) throw err('ERR_D_DUP', 'D 记录重复 ' + k); dKeys.add(k); }
  for (const e of expectedD) if (!dKeys.has(`${e.issue}|${e.model}|${e.missed}`)) throw err('ERR_D_SET', 'D 记录缺失 ' + e.issue + ' ' + e.model);
  if (dKeys.size !== 10) throw err('ERR_D_SET', 'D 记录多余或不足');

  // 原始补全记录完整性
  const expectedJoint = [];
  for (const rec of records) {
    const poolOut = []; for (let x = 1; x <= 35; x++) if (!rec.pool.includes(x)) poolOut.push(x);
    if (poolOut.length !== 26 || new Set(poolOut).size !== 26) throw err('ERR_JOINT_POOL', '池外不是26 ' + rec.issue + ' ' + rec.model);
    for (const x of poolOut) expectedJoint.push({ issue: rec.issue, model: rec.model, pool: rec.pool, x, set: [...rec.F, x].sort((a, b) => a - b) });
  }
  if (expectedJoint.length !== 1222 || new Set(expectedJoint.map(j => j.issue + '|' + j.model + '|' + j.x)).size !== 1222 || new Set(expectedJoint.map(j => j.issue + '|' + key(j.pool) + '|' + j.x)).size !== 780) throw err('ERR_JOINT_COUNT', '补全数量错误');
  const jointMap = new Map();
  for (const j of data.r03Joint) {
    const k = `${j.issue}|${j.model}|${j.x}`;
    if (jointMap.has(k)) throw err('ERR_JOINT_DUP', '原始补全重复 ' + k);
    jointMap.set(k, j);
  }
  if (jointMap.size !== 1222 || new Set([...jointMap.values()].map(j => j.issue + '|' + key(j.pool) + '|' + j.x)).size !== 780) throw err('ERR_JOINT_SET', '原始补全数量/去重错误');
  for (const e of expectedJoint) {
    const j = jointMap.get(`${e.issue}|${e.model}|${e.x}`);
    if (!j || key(j.pool) !== key(e.pool) || key(j.set) !== key(e.set)) throw err('ERR_JOINT_SET', '原始补全不一致 ' + e.issue + ' ' + e.model + ' ' + e.x);
  }

  // 逐期基准重复键与层校验（沿用 R03A2）
  const perKey = new Set();
  for (const b of data.r03aPerRecord) { const k = b.issue + '|' + b.model; if (perKey.has(k)) throw err('ERR_DUP_KEY', '重复逐期基准 ' + k); perKey.add(k); }
  for (const [issue, ld] of Object.entries(data.r03aLayer)) {
    if (ld.U0.length !== 35 || new Set(ld.U0).size !== 35 || ld.U0.some(n => n < 1 || n > 35)) throw err('ERR_U0', 'U0错误 ' + issue);
    if (!ld.U3.every(n => ld.U2.includes(n)) || !ld.U2.every(n => ld.U1.includes(n)) || !ld.U1.every(n => ld.U0.includes(n))) throw err('ERR_U_INCLUSION', '包含关系失败 ' + issue);
    if (ld.part1.reduce((a, b) => a + b, 0) !== ld.C1 * 5 || ld.part2.reduce((a, b) => a + b, 0) !== ld.C2 * 5 || ld.part3.reduce((a, b) => a + b, 0) !== ld.C3 * 5) throw err('ERR_PART_SUM', '参与次数和失败 ' + issue);
    if (ld.ratio1.some((v, i) => Math.abs(v - ld.part1[i] / ld.C1) > 1e-12) || ld.ratio2.some((v, i) => Math.abs(v - ld.part2[i] / ld.C2) > 1e-12) || ld.ratio3.some((v, i) => Math.abs(v - ld.part3[i] / ld.C3) > 1e-12)) throw err('ERR_PART_RATIO', '参与比例失败 ' + issue);
  }

  // 56 U3-P
  const u3Expected = [];
  for (const issue of issueSet) {
    const r1 = r01.get(issue); const ld = data.r03aLayer[issue];
    for (const model of ['M0', 'M2']) {
      const pool = (model === 'M0' ? r1.m0Pool : r1.m2Pool).slice().sort((a, b) => a - b);
      if (pool.length !== 9 || new Set(pool).size !== 9 || pool.some(n => n < 1 || n > 35)) throw err('ERR_POOL', '九码池非法');
      if (!pool.every(n => ld.U3.includes(n))) throw err('ERR_POOL_SUBSET', 'P⊆U3失败');
      u3Expected.push({ issue, model, pool, U3: ld.U3, U3_minus_P: ld.U3.filter(n => !pool.includes(n)), count: ld.U3.filter(n => !pool.includes(n)).length });
    }
  }
  if (u3Expected.length !== 56 || data.r03a1U3.length !== 56) throw err('ERR_U3P_COUNT', 'U3-P数量错误');
  for (let i = 0; i < 56; i++) { const a = u3Expected[i], b = data.r03a1U3[i]; if (JSON.stringify(a) !== JSON.stringify(b)) throw err('ERR_U3P', 'U3-P不一致 ' + a.issue + ' ' + a.model); }

  // E/J
  for (const rec of records) {
    const ld = data.r03aLayer[rec.issue]; const b = data.r03aPerRecord.find(x => x.issue === rec.issue && x.model === rec.model);
    if (!b) throw err('ERR_MISSING', '缺 baseline ' + rec.issue + ' ' + rec.model);
    const poolOut = ld.U0.filter(n => !rec.pool.includes(n));
    const expE = { E1: poolOut.filter(n => !ld.U1.includes(n)), E2: poolOut.filter(n => ld.U1.includes(n) && !ld.U2.includes(n)), E3: poolOut.filter(n => ld.U2.includes(n) && !ld.U3.includes(n)), E4: poolOut.filter(n => ld.U3.includes(n)) };
    for (const k of ['E1', 'E2', 'E3', 'E4']) if (key(b.E[k].slice().sort((a, b) => a - b)) !== key(expE[k].slice().sort((a, b) => a - b))) throw err('ERR_E_LIST', 'E层清单不一致 ' + rec.issue + ' ' + rec.model);
    if (!b.J.J3.every(x => b.J.J2.includes(x)) || !b.J.J2.every(x => b.J.J1.includes(x))) throw err('ERR_J', 'J包含失败 ' + rec.issue + ' ' + rec.model);
    if (!b.J.J3.every(x => ld.U3.includes(x))) throw err('ERR_J', 'J3不属于U3 ' + rec.issue + ' ' + rec.model);
    for (const k of ['E1', 'E2', 'E3', 'E4']) if (b.E.counts[k] !== b.E[k].length || Math.abs(b.E.prob[k] - b.E[k].length / 26) > 1e-12) throw err('ERR_E_PROB', 'E概率失败');
    for (const k of ['J1', 'J2', 'J3']) if (b.J.counts[k] !== b.J[k].length || Math.abs(b.J.prob[k] - b.J[k].length / 26) > 1e-12) throw err('ERR_J_PROB', 'J概率失败');
  }
  for (const rec of records) {
    const b = data.r03aPerRecord.find(x => x.issue === rec.issue && x.model === rec.model);
    const orig = data.r03Joint.filter(j => j.issue === rec.issue && j.model === rec.model);
    for (const k of ['J1', 'J2', 'J3']) { const set = new Set(orig.filter(j => j[k]).map(j => j.x)); if (set.size !== b.J[k].length || b.J[k].some(x => !set.has(x))) throw err('ERR_J_JOINT', 'J与原始补全不一致'); }
  }

  // 42 组：字段类型检查 + 数值比较
  const conditional = {};
  for (const model of ['M0', 'M2']) { conditional[model] = {}; for (const seg of ['all', 'early', 'late']) {
    const recs = records.filter(r => r.model === model).filter(r => seg === 'all' ? true : segOf(r.issue) === seg);
    const out = { n: recs.length };
    for (const k of ['E1', 'E2', 'E3', 'E4', 'J1', 'J2', 'J3']) {
      const bMap = new Map(recs.map(r => [r.issue, data.r03aPerRecord.find(x => x.issue === r.issue && x.model === r.model)]));
      const actual = k.startsWith('E') ? recs.filter(r => { const ld = data.r03aLayer[r.issue]; const m = r.m; if (k === 'E1') return !ld.U1.includes(m); if (k === 'E2') return ld.U1.includes(m) && !ld.U2.includes(m); if (k === 'E3') return ld.U2.includes(m) && !ld.U3.includes(m); return ld.U3.includes(m); }).length : recs.filter(r => bMap.get(r.issue).J[k].includes(r.m)).length;
      const probs = recs.map(r => k.startsWith('E') ? bMap.get(r.issue).E.prob[k] : bMap.get(r.issue).J.prob[k]);
      const expected = probs.reduce((a, b) => a + b, 0);
      const dp = poissonBinomial(probs);
      out[k] = { actual, expected, diff: actual - expected, ratio: expected > 0 ? actual / expected : null, ci95: [quantile(dp, 0.025), quantile(dp, 0.975)] };
    }
    conditional[model][seg] = out;
  } }
  for (const model of ['M0', 'M2']) for (const seg of ['all', 'early', 'late']) for (const k of ['E1', 'E2', 'E3', 'E4', 'J1', 'J2', 'J3']) {
    const a = conditional[model][seg][k], b = data.r03Summary.conditional[model][seg][k];
    for (const o of [a, b]) {
      for (const f of ['actual', 'expected', 'diff', 'ratio', 'ci95']) if (!Object.hasOwn(o, f)) throw err('ERR_42_FIELD', `42字段缺失 ${model}|${seg}|${k}.${f}`);
      if (!Number.isInteger(o.actual) || o.actual < 0) throw err('ERR_42_TYPE', 'actual 非法');
      if (!Number.isFinite(o.expected) || !Number.isFinite(o.diff)) throw err('ERR_42_TYPE', 'expected/diff 非法');
      if (o.expected > 0 ? !Number.isFinite(o.ratio) : o.ratio !== null) throw err('ERR_42_TYPE', 'ratio 非法');
      if (!Array.isArray(o.ci95) || o.ci95.length !== 2 || !o.ci95.every(Number.isInteger) || o.ci95[0] > o.ci95[1]) throw err('ERR_42_TYPE', 'ci95 非法');
    }
    if (a.actual !== b.actual || Math.abs(a.expected - b.expected) > 1e-12 || Math.abs(a.diff - b.diff) > 1e-12 || (a.ratio === null ? b.ratio !== null : Math.abs(a.ratio - b.ratio) > 1e-12) || a.ci95[0] !== b.ci95[0] || a.ci95[1] !== b.ci95[1]) throw err('ERR_42', `42组不一致 ${model}|${seg}|${k}`);
  }

  // 联动
  function linkage(joint, layerMap) {
    const all = { u3: 0, j3: 0 }; const seen = new Set(); const dedup = { u3: 0, j3: 0 };
    for (const j of joint) { const u3 = layerMap[j.issue].U3.includes(j.x); if (u3) all.u3++; if (u3 && j.J3) all.j3++; const kk = j.issue + '|' + key(j.pool) + '|' + j.x; if (!seen.has(kk)) { seen.add(kk); if (u3) dedup.u3++; if (u3 && j.J3) dedup.j3++; } }
    return { all: { u3: all.u3, j3: all.j3, u3NotJ3: all.u3 - all.j3 }, dedup: { u3: dedup.u3, j3: dedup.j3, u3NotJ3: dedup.u3 - dedup.j3 } };
  }
  const origLink = linkage(data.r03Joint, data.r03Layer);
  const corrLink = linkage((() => { const arr = []; for (const rec of records) { const b = data.r03aPerRecord.find(x => x.issue === rec.issue && x.model === rec.model); const poolOut = data.r03aLayer[rec.issue].U0.filter(n => !rec.pool.includes(n)); for (const x of poolOut) arr.push({ issue: rec.issue, pool: rec.pool, x, J3: b.J.J3.includes(x) }); } return arr; })(), data.r03aLayer);
  if (JSON.stringify(origLink) !== JSON.stringify(corrLink)) throw err('ERR_LINK', '联动不一致');

  // D 角色
  for (const d of data.r03aD) {
    const rows = rowsForIssue(npy, d.issue); if (!rows) throw err('ERR_D_ROWS', '无冻结行');
    const miss = data.r02aMiss.find(x => x.issue === d.issue && x.model === d.model);
    if (!miss || miss.role !== d.actualRole || miss.missed !== d.missed || miss.oldBand !== d.oldBand || miss.newBand !== d.newBand) throw err('ERR_D_R02A', 'D 与 R02A 不一致');
    const roleCounts = new Map();
    for (const row of rows) { const i = row.nums.indexOf(d.missed); if (i >= 0) { const z = row.role[i]; roleCounts.set(z, (roleCounts.get(z) || 0) + 1); } }
    const expectedRoles = [...roleCounts.entries()].sort((a, b) => a[0] - b[0]).map(([role, participation]) => ({ role, participation, ratio: participation / rows.length }));
    if (JSON.stringify(d.rolesCanAssume) !== JSON.stringify(expectedRoles)) throw err('ERR_D_ROLES', 'D 角色不一致');
    const poolSame = [];
    for (const p of d.pool) { if (rows.some(row => { const i = row.nums.indexOf(p); return i >= 0 && row.role[i] === d.actualRole; })) poolSame.push(p); }
    if (JSON.stringify(poolSame) !== JSON.stringify(d.poolSameRole)) throw err('ERR_D_POOL_ROLE', 'D 池内同角色不一致');
  }
  return { records, conditional, origLink, corrLink, u3Expected };
}

// ---------- 运行 ----------
let data; try { data = buildData(); } catch (e) { console.error('DATA LOAD FAIL', e.message); process.exit(1); }
let result;
try { result = validateAll(data); } catch (e) { console.error('VALIDATE FAIL', e.code, e.message); fs.writeFileSync(path.join(DIR, 'R03A3_validation_results.json'), JSON.stringify({ overallPassed: false, error: { code: e.code, message: e.message } }, null, 2)); process.exit(1); }
fs.writeFileSync(path.join(DIR, 'R03A3_validation_results.json'), JSON.stringify({ overallPassed: true, counts: { records: result.records.length, u3P: result.u3Expected.length }, conditional: result.conditional, linkage: { original: result.origLink, corrected: result.corrLink } }, null, 2));
fs.writeFileSync(path.join(DIR, 'R03A3_input_manifest.json'), JSON.stringify({ files: Object.fromEntries(Object.entries(data.filePaths).filter(([k]) => k !== 'npyDir').map(([k, v]) => [k, { path: v, sha256: sha256(v) }])), npy: Object.fromEntries(Object.entries(data.inputFingerprints.npy).map(([k, v]) => [k, { path: path.join(NPY_DIR, k), sha256: v }])), npz: data.inputFingerprints.npz }, null, 2));

function deepClone(obj) { return structuredClone(obj); }
const tests = [];
function runTest(name, mutate, expectedCode, info) {
  const d = deepClone(data);
  const before = JSON.stringify(info ? info(d) : null);
  mutate(d);
  const after = JSON.stringify(info ? info(d) : null);
  let caught = false, actualCode = null, msg = null;
  try { validateAll(d); } catch (e) { caught = true; actualCode = e.code; msg = e.message; }
  const changed = before !== after;
  tests.push({ name, changed, expectedCode, actualCode, caught, passed: changed && caught && actualCode === expectedCode, errorMessage: msg });
}
runTest('T01 修改D实际角色编号', d => { d.r03aD[0].actualRole = d.r03aD[0].actualRole === 5 ? 6 : 5; }, 'ERR_D_R02A', d => ({ v: d.r03aD[0].actualRole }));
runTest('T02 修改D可承担角色编号', d => { d.r03aD[0].rolesCanAssume[0].role = 99; }, 'ERR_D_ROLES', d => ({ v: d.r03aD[0].rolesCanAssume[0].role }));
runTest('T03 修改D池内同角色号码', d => { d.r03aD[0].poolSameRole.push(99); }, 'ERR_D_POOL_ROLE', d => ({ v: d.r03aD[0].poolSameRole.join(',') }));
runTest('T04 重复逐期基准记录', d => { d.r03aPerRecord.push(structuredClone(d.r03aPerRecord[0])); }, 'ERR_DUP_KEY', d => ({ n: d.r03aPerRecord.length }));
runTest('T05 清空某一期U0', d => { const k = Object.keys(d.r03aLayer)[0]; d.r03aLayer[k].U0 = []; }, 'ERR_U0', d => ({ v: d.r03aLayer[Object.keys(d.r03aLayer)[0]].U0.length }));
runTest('T06 修改参与次数', d => { const k = Object.keys(d.r03aLayer)[0]; d.r03aLayer[k].part1[0] += 1; }, 'ERR_PART_SUM', d => ({ v: d.r03aLayer[Object.keys(d.r03aLayer)[0]].part1[0] }));
runTest('T07 修改参与比例', d => { const k = Object.keys(d.r03aLayer)[0]; d.r03aLayer[k].ratio1[0] += 0.1; }, 'ERR_PART_RATIO', d => ({ v: d.r03aLayer[Object.keys(d.r03aLayer)[0]].ratio1[0] }));
runTest('T08 修改J3候补号码', d => { const b = d.r03aPerRecord[0]; if (b.J.J3.length) b.J.J3[0] = 999; }, 'ERR_J', d => ({ v: d.r03aPerRecord[0].J.J3.join(',') }));
runTest('T09 修改R03参考实际次数', d => { d.r03Summary.conditional.M0.all.E3.actual += 1; }, 'ERR_42', d => ({ v: d.r03Summary.conditional.M0.all.E3.actual }));
runTest('T10 修改R03参考比例ratio', d => { d.r03Summary.conditional.M0.all.E3.ratio += 0.5; }, 'ERR_42', d => ({ v: d.r03Summary.conditional.M0.all.E3.ratio }));
runTest('T11 修改原始联动J3布尔值', d => { const j = d.r03Joint[0]; j.J3 = !j.J3; }, 'ERR_J_JOINT', d => ({ v: d.r03Joint[0].J3 }));
runTest('T12 修改输入摘要校验值', d => { d.inputFingerprints.npy['issue.npy'] = 'deadbeef'; }, 'ERR_FINGERPRINT', d => ({ v: d.inputFingerprints.npy['issue.npy'] }));
runTest('T13 删除1条D类角色记录', d => { d.r03aD.pop(); }, 'ERR_D_SET', d => ({ n: d.r03aD.length }));
runTest('T14 删除17012期M0候补03的原始补全记录', d => { d.r03Joint = d.r03Joint.filter(j => !(j.issue === '17012' && j.model === 'M0' && j.x === 3)); }, 'ERR_JOINT_SET', d => ({ n: d.r03Joint.length }));
runTest('T15 删除M0全部时段J3的ratio字段', d => { delete d.r03Summary.conditional.M0.all.J3.ratio; }, 'ERR_42_FIELD', d => ({ has: Object.hasOwn(d.r03Summary.conditional.M0.all.J3, 'ratio') }));
runTest('T16 添加1条重复的原始补全记录', d => { d.r03Joint.push(structuredClone(d.r03Joint[0])); }, 'ERR_JOINT_DUP', d => ({ n: d.r03Joint.length }));
runTest('T17 删除1条D并复制另一条保持总数10', d => { d.r03aD[0] = structuredClone(d.r03aD[1]); }, 'ERR_D_DUP', d => ({ keys: d.r03aD.map(x => x.issue + '|' + x.model + '|' + x.missed).join(';') }));
runTest('T18 删除1条补全并复制另一条保持总数1222', d => { d.r03Joint[0] = structuredClone(d.r03Joint[1]); }, 'ERR_JOINT_DUP', d => ({ k: d.r03Joint[0].issue + '|' + d.r03Joint[0].model + '|' + d.r03Joint[0].x }));

fs.writeFileSync(path.join(DIR, 'R03A3_negative_tests.json'), JSON.stringify(tests, null, 2));
const overallPassed = result && tests.every(t => t.passed);
fs.writeFileSync(path.join(DIR, 'R03A3_final_audit.json'), JSON.stringify({ overallPassed, normalPassed: true, tests, environment: { node: process.version, platform: process.platform, built: new Date().toISOString() }, fingerprints: data.inputFingerprints, npzVer: data.npzVer }, null, 2));
console.log('normal passed, negative tests', tests.map(t => `${t.name}:${t.passed}`).join(' '));
console.log('overallPassed', overallPassed);
process.exit(overallPassed ? 0 : 1);
