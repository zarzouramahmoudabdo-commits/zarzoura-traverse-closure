
/* engine.js - Traverse Pro: Bowditch + Least Squares (Node & Browser) */
(function (g) {
  'use strict';
  const D2R = Math.PI / 180, R2D = 180 / Math.PI, TAU = 2 * Math.PI;
  const sum = a => a.reduce((s, x) => s + x, 0);
  const n360 = x => ((x % 360) + 360) % 360;
  const w180 = x => { x = n360(x); return x > 180 ? x - 360 : x; };
  const wPi = x => { while (x > Math.PI) x -= TAU; while (x <= -Math.PI) x += TAU; return x; };

  // DDD.MMSS (default) | "123°45'30\"" | decimal degrees (fmt='deg')
  function parseAngle(v, fmt) {
    if (fmt === 'deg') return parseFloat(v);
    let s = String(v).trim(), neg = false;
    if (s[0] === '-') { neg = true; s = s.slice(1); }
    let d, m, sec;
    if (/[°'"′″\s:]/.test(s)) {
      const p = s.match(/\d+(\.\d+)?/g).map(Number); d = p[0] || 0; m = p[1] || 0; sec = p[2] || 0;
    } else {
      const [i, f = ''] = s.split('.'); const ff = f.padEnd(4, '0');
      d = +i; m = +ff.slice(0, 2); sec = parseFloat(ff.slice(2, 4) + (ff.length > 4 ? '.' + ff.slice(4) : ''));
    }
    const r = d + m / 60 + sec / 3600; return neg ? -r : r;
  }
  function toDMS(deg, p = 1) {
    const sg = deg < 0 ? '-' : ''; deg = Math.abs(deg);
    let d = Math.floor(deg), mm = (deg - d) * 60, m = Math.floor(mm), s = +((mm - m) * 60).toFixed(p);
    if (s >= 60) { s = 0; m++; } if (m >= 60) { m = 0; d++; }
    return sg + d + '°' + String(m).padStart(2, '0') + "'" + s.toFixed(p).padStart(p ? 3 + p : 2, '0') + '"';
  }

  function inv(M) {
    const n = M.length;
    const A = M.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-20) throw new Error('Singular matrix - check geometry');
      [A[c], A[p]] = [A[p], A[c]];
      const d = A[c][c]; for (let j = 0; j < 2 * n; j++) A[c][j] /= d;
      for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c]; if (f) for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[c][j]; }
    }
    return A.map(r => r.slice(n));
  }

  // ---- azimuth partials (radians): az = atan2(dE, dN)
  function azp(a, b, nd) {
    const dE = nd[b].E - nd[a].E, dN = nd[b].N - nd[a].N, d2 = dE * dE + dN * dN;
    return { az: Math.atan2(dE, dN), a: [-dN / d2, dE / d2], b: [dN / d2, -dE / d2], d: Math.sqrt(d2), dE, dN };
  }
  function lin(o, nd) {
    if (o.t === 'dist') {
      const q = azp(o.i, o.j, nd);
      return { c: q.d, parts: [[o.i, -q.dE / q.d, -q.dN / q.d], [o.j, q.dE / q.d, q.dN / q.d]] };
    }
    if (o.t === 'az') {
      const q = azp(o.i, o.j, nd);
      return { c: q.az, parts: [[o.i, q.a[0], q.a[1]], [o.j, q.b[0], q.b[1]]] };
    }
    const f = azp(o.s, o.f, nd), b = azp(o.s, o.b, nd);
    let c = f.az - b.az; c = ((c % TAU) + TAU) % TAU;
    return { c, parts: [[o.s, f.a[0] - b.a[0], f.a[1] - b.a[1]], [o.f, f.b[0], f.b[1]], [o.b, -b.b[0], -b.b[1]]] };
  }

  function leastSquares(nd, obs, fixed) {
    const col = nd.map(() => -1); let nu = 0;
    nd.forEach((_, i) => { if (!fixed.has(i)) { col[i] = nu; nu += 2; } });
    if (!nu) return null;
    let N, it = 0;
    for (; it < 15; it++) {
      N = Array.from({ length: nu }, () => new Array(nu).fill(0)); const n = new Array(nu).fill(0);
      for (const o of obs) {
        const { c, parts } = lin(o, nd);
        const l = o.t === 'dist' ? o.v - c : wPi(o.v - c), w = 1 / (o.s2 * o.s2);
        const row = [];
        for (const [k, dE, dN] of parts) if (col[k] >= 0) { row.push([col[k], dE]); row.push([col[k] + 1, dN]); }
        for (const [a, va] of row) { n[a] += w * va * l; for (const [b, vb] of row) N[a][b] += w * va * vb; }
      }
      const Q = inv(N); let mx = 0;
      const dx = Q.map(r => sum(r.map((q, j) => q * n[j])));
      nd.forEach((p, i) => { if (col[i] >= 0) { p.E += dx[col[i]]; p.N += dx[col[i] + 1]; } });
      mx = Math.max(...dx.map(Math.abs)); if (mx < 1e-9) { it++; break; }
    }
    let vtpv = 0; const res = [];
    for (const o of obs) {
      const { c } = lin(o, nd); const v = o.t === 'dist' ? o.v - c : wPi(o.v - c);
      vtpv += (v / o.s2) ** 2; res.push({ t: o.t, v: o.t === 'dist' ? v * 1000 : v * R2D * 3600 });
    }
    const dof = obs.length - nu, s0 = dof > 0 ? Math.sqrt(vtpv / dof) : null, Q = inv(N);
    return { dof, s0, iterations: it, res, Q, col };
  }

  function adjust(inp) {
    const type = inp.type, fmt = inp.angleFormat || 'dms';
    const sg = Object.assign({ angSec: 5, distMm: 3, distPpm: 2, tolK: 10 }, inp.sigma || {});
    const names = inp.names, dist = inp.dists.map(Number), m = dist.length;
    const angs = inp.angles.map(a => parseAngle(a, fmt)), azS = parseAngle(inp.azStart, fmt);
    const P0 = inp.start;
    const need = { loop: [m, m], connecting: [m + 1, m + 1], open: [m + 1, m] }[type];
    if (!need) throw new Error('type must be loop | connecting | open');
    if (names.length !== need[0] || angs.length !== need[1]) throw new Error(`${type}: expected ${need[0]} names & ${need[1]} angles for ${m} legs`);
    if (type === 'loop' && m < 3) throw new Error('loop needs at least 3 legs');
    if (type === 'connecting' && !(inp.end && inp.azEnd !== undefined)) throw new Error('connecting needs end + azEnd');

    // 1) angular misclosure & distribution
    let fa = 0, mode = null, nAng = angs.length, adj = angs.slice(), azEnd = null;
    if (type === 'loop') {
      const s = sum(angs), ei = (m - 2) * 180, ee = (m + 2) * 180;
      if (Math.abs(s - ei) <= Math.abs(s - ee)) { mode = 'interior'; fa = s - ei; } else { mode = 'exterior'; fa = s - ee; }
    } else if (type === 'connecting') {
      azEnd = parseAngle(inp.azEnd, fmt);
      fa = w180(n360(azS + sum(angs) + 180 * (m + 1)) - azEnd);
    }
    if (type !== 'open') adj = angs.map(a => a - fa / nAng);

    // 2) azimuths
    const az = [];
    az[0] = type === 'loop' ? n360(azS) : n360(azS + 180 + adj[0]);
    for (let i = 1; i < m; i++) az[i] = n360(az[i - 1] + 180 + adj[i]);

    // 3) raw coordinates + Bowditch
    const E = [P0.E], N = [P0.N];
    for (let i = 0; i < m; i++) { E[i + 1] = E[i] + dist[i] * Math.sin(az[i] * D2R); N[i + 1] = N[i] + dist[i] * Math.cos(az[i] * D2R); }
    const tgt = type === 'loop' ? P0 : type === 'connecting' ? inp.end : null;
    const fE = tgt ? E[m] - tgt.E : 0, fN = tgt ? N[m] - tgt.N : 0, per = sum(dist), lin0 = Math.hypot(fE, fN);
    const bE = [], bN = []; let cum = 0;
    for (let i = 0; i <= m; i++) { if (i) cum += dist[i - 1]; bE[i] = E[i] - fE * cum / per; bN[i] = N[i] - fN * cum / per; }
    const K = type === 'loop' ? m : m + 1;
    const bow = names.map((nm, i) => ({ name: nm, E: bE[i], N: bN[i], rawE: E[i], rawN: N[i] }));
    const legs = dist.map((d, i) => ({ from: names[i], to: names[(i + 1) % K], dist: d, az: az[i], azDMS: toDMS(az[i]) }));

    // 4) Least squares
    const nd = [], fixed = new Set(), obs = [];
    for (let i = 0; i < K; i++) nd.push({ E: bE[i], N: bN[i] });
    const sA = sg.angSec * D2R / 3600, sD = d => sg.distMm / 1000 + sg.distPpm * d * 1e-6;
    let iRO = -1, iRO2 = -1;
    if (type !== 'loop') {
      iRO = nd.length; nd.push({ E: P0.E - 100 * Math.sin(azS * D2R), N: P0.N - 100 * Math.cos(azS * D2R) }); fixed.add(iRO);
    }
    if (type === 'connecting') {
      iRO2 = nd.length; nd.push({ E: inp.end.E + 100 * Math.sin(azEnd * D2R), N: inp.end.N + 100 * Math.cos(azEnd * D2R) }); fixed.add(iRO2);
      nd[m].E = inp.end.E; nd[m].N = inp.end.N; fixed.add(m);
    }
    fixed.add(0); nd[0].E = P0.E; nd[0].N = P0.N;
    for (let i = 0; i < m; i++) obs.push({ t: 'dist', i, j: (i + 1) % K, v: dist[i], s2: sD(dist[i]) });
    for (let i = 0; i < nAng; i++) {
      const s = i, b = type === 'loop' ? (i - 1 + m) % m : (i === 0 ? iRO : i - 1);
      const f = type === 'loop' ? (i + 1) % m : (i === m ? iRO2 : i + 1);
      obs.push({ t: 'ang', s, b, f, v: angs[i] * D2R, s2: sA });
    }
    if (type === 'loop') obs.push({ t: 'az', i: 0, j: 1, v: azS * D2R, s2: 0.1 * D2R / 3600 });
    const ls = leastSquares(nd, obs, fixed), k0 = ls && ls.s0 ? ls.s0 : 1;
    const lsOut = names.map((nm, i) => {
      const c = ls.col[i], sE = c >= 0 ? k0 * Math.sqrt(ls.Q[c][c]) * 1000 : 0, sN = c >= 0 ? k0 * Math.sqrt(ls.Q[c + 1][c + 1]) * 1000 : 0;
      return { name: nm, E: nd[i].E, N: nd[i].N, sE_mm: sE, sN_mm: sN };
    });
    const compare = names.map((nm, i) => {
      const dE = (lsOut[i].E - bow[i].E) * 1000, dN = (lsOut[i].N - bow[i].N) * 1000;
      return { name: nm, dE_mm: dE, dN_mm: dN, d_mm: Math.hypot(dE, dN) };
    });
    const tol = sg.tolK * Math.sqrt(nAng);
    return {
      type, mode, legs, perimeter: per,
      angular: { misclosureSec: fa * 3600, toleranceSec: tol, ok: type === 'open' ? null : Math.abs(fa * 3600) <= tol },
      linear: { fE, fN, misclosure: lin0, ratio: lin0 > 0 && tgt ? Math.round(per / lin0) : null },
      bowditch: bow,
      ls: { stations: lsOut, sigma0: ls.s0, dof: ls.dof, iterations: ls.iterations, residuals: ls.res },
      compare
    };
  }
  const API = { adjust, parseAngle, toDMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else g.TraverseEngine = API;
})(this);
