/* report.js - before/after table + numbered drawing sheet (SVG) */
(function (g) {
  'use strict';
  const T = typeof require !== 'undefined' ? require('./engine.js') : g.TraverseEngine;
  const D2R = Math.PI / 180, n360 = x => ((x % 360) + 360) % 360;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // coordinates from raw field observations (no adjustment at all)
  function observed(inp) {
    const fmt = inp.angleFormat || 'dms', loop = inp.type === 'loop';
    const A = inp.angles.map(a => T.parseAngle(a, fmt)), azS = T.parseAngle(inp.azStart, fmt);
    const d = inp.dists.map(Number), m = d.length, az = [];
    az[0] = loop ? n360(azS) : n360(azS + 180 + A[0]);
    for (let i = 1; i < m; i++) az[i] = n360(az[i - 1] + 180 + A[i]);
    const E = [inp.start.E], N = [inp.start.N];
    for (let i = 0; i < m; i++) { E[i + 1] = E[i] + d[i] * Math.sin(az[i] * D2R); N[i + 1] = N[i] + d[i] * Math.cos(az[i] * D2R); }
    return { E, N };
  }

  // which: 'bowditch' | 'ls'.  Start point stays FIXED; error goes to the other points.
  function build(inp, res, which) {
    const ob = observed(inp), m = inp.dists.length, loop = inp.type === 'loop', conn = inp.type === 'connecting';
    const af = which === 'ls' ? res.ls.stations : res.bowditch;
    const mk = (no, name, bE, bN, aE, aN, note) => ({ no, name, bE, bN, aE, aN, dE: (aE - bE) * 1000, dN: (aN - bN) * 1000, note });
    const rows = af.map((a, i) => mk(i + 1, a.name, ob.E[i], ob.N[i], a.E, a.N, i === 0 || (conn && i === m) ? 'ثابتة' : ''));
    if (loop) rows.push(mk(1, af[0].name + ' (إقفال)', ob.E[m], ob.N[m], inp.start.E, inp.start.N, 'إقفال'));
    return { rows, meta: { type: inp.type, method: which, angular: res.angular, linear: res.linear } };
  }

  function toCSV(rows) {
    const h = 'No,Name,E_before,N_before,E_after,N_after,dE_mm,dN_mm';
    return '\ufeff' + [h].concat(rows.map(r => [r.no, r.name, r.bE.toFixed(3), r.bN.toFixed(3), r.aE.toFixed(3), r.aN.toFixed(3), r.dE.toFixed(1), r.dN.toFixed(1)].join(','))).join('\n');
  }

  function sheetSVG(pack, title) {
    const rows = pack.rows, W = 900, H = 540, pad = 60, loop = pack.meta.type === 'loop';
    const stn = loop ? rows.slice(0, -1) : rows;
    const aE = r => r.aE, aN = r => r.aN;
    const xs = stn.map(aE), ys = stn.map(aN);
    const minE = Math.min(...xs), maxE = Math.max(...xs), minN = Math.min(...ys), maxN = Math.max(...ys);
    const ext = Math.max(maxE - minE, maxN - minN, 1);
    const maxShift = Math.max(...rows.map(r => Math.hypot(r.bE - r.aE, r.bN - r.aN)));
    let k = maxShift > 0 ? Math.round(0.06 * ext / maxShift) : 1; if (k < 2) k = 1;
    const s = Math.min((W - 2 * pad) / Math.max(maxE - minE, 1e-6), (H - 130 - pad) / Math.max(maxN - minN, 1e-6));
    const ox = (W - (maxE - minE) * s) / 2, oy = 90 + ((H - 90 - pad) - (maxN - minN) * s) / 2;
    const X = e => ox + (e - minE) * s, Y = n => oy + (maxN - n) * s;
    const disp = r => ({ E: r.aE + k * (r.bE - r.aE), N: r.aN + k * (r.bN - r.aN) });
    const P = (e, n) => X(e).toFixed(1) + ',' + Y(n).toFixed(1);
    let o = '';
    // after polygon
    o += `<polyline fill="none" stroke="#1565c0" stroke-width="2" points="${stn.concat(loop ? [stn[0]] : []).map(r => P(r.aE, r.aN)).join(' ')}"/>`;
    // before polyline (displaced x k)
    o += `<polyline fill="none" stroke="#d32f2f" stroke-width="1.5" stroke-dasharray="6,4" points="${rows.map(r => { const d = disp(r); return P(d.E, d.N); }).join(' ')}"/>`;
    rows.forEach(r => { const d = disp(r), x = X(d.E), y = Y(d.N);
      o += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#fff" stroke="#d32f2f"/>`; });
    stn.forEach(r => {
      const x = X(r.aE), y = Y(r.aN);
      o += r.note === 'ثابتة' ? `<path d="M${x - 7},${y + 6} L${x + 7},${y + 6} L${x},${y - 8} Z" fill="#1565c0"/>` : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#1565c0"/>`;
      o += `<text x="${(x + 9).toFixed(1)}" y="${(y - 9).toFixed(1)}" font-size="15" font-weight="bold" fill="#0d47a1">${esc(r.no)}</text>`;
    });
    // header
    const m = pack.meta, ang = m.angular, ln = m.linear;
    const head = `<text x="${W / 2}" y="28" text-anchor="middle" font-size="20" font-weight="bold">${esc(title || 'لوحة تقفيل الترافيرس')}</text>` +
      `<text x="${W / 2}" y="52" text-anchor="middle" font-size="13" fill="#333">${m.type !== 'open' ? `${ang ? 'الخطأ الزاوي ' + ang.misclosureSec.toFixed(1) + '″ — ' : ''}الخطأ الطولي ${ln.misclosure.toFixed(3)} م — الدقة 1:${ln.ratio} — طريقة: ${m.label || (m.method === 'ls' ? 'المربعات الصغرى' : 'Bowditch')}` : 'ترافيرس مفتوح'}</text>` +
      `<g font-size="12"><line x1="30" y1="75" x2="70" y2="75" stroke="#1565c0" stroke-width="2"/><text x="76" y="79">بعد التعديل</text>` +
      `<line x1="170" y1="75" x2="210" y2="75" stroke="#d32f2f" stroke-width="1.5" stroke-dasharray="6,4"/><text x="216" y="79">قبل التعديل${k > 1 ? ' (الفروق مكبّرة ×' + k + ')' : ''}</text>` +
      `<path d="M560,81 L574,81 L567,67 Z" fill="#1565c0"/><text x="580" y="79">نقطة ثابتة (لا تتغير)</text></g>`;
    // table
    const cw = [50, 100, 125, 125, 125, 125, 105, 105], hd = ['رقم', 'النقطة', 'E قبل', 'N قبل', 'E بعد', 'N بعد', 'ΔE مم', 'ΔN مم'];
    let ty = H, tx = 20; const rh = 24; let t = '';
    const cell = (i, y, txt, bold) => { let x = tx; for (let j = 0; j < i; j++) x += cw[j]; return `<text x="${x + cw[i] / 2}" y="${y + 16}" text-anchor="middle" font-size="12" ${bold ? 'font-weight="bold"' : 'font-family="monospace"'}>${esc(txt)}</text>`; };
    t += `<rect x="${tx}" y="${ty}" width="860" height="${rh}" fill="#e3f2fd" stroke="#90a4ae"/>` + hd.map((h, i) => cell(i, ty, h, true)).join('');
    rows.forEach((r, n) => {
      const y = ty + rh * (n + 1);
      t += `<rect x="${tx}" y="${y}" width="860" height="${rh}" fill="${r.note === 'ثابتة' ? '#fff8e1' : n % 2 ? '#fafafa' : '#fff'}" stroke="#cfd8dc"/>`;
      [r.no, r.name, r.bE.toFixed(3), r.bN.toFixed(3), r.aE.toFixed(3), r.aN.toFixed(3), r.dE.toFixed(1), r.dN.toFixed(1)].forEach((v, i) => { t += cell(i, y, v, i < 2); });
    });
    const Ht = H + rh * (rows.length + 1) + 20;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Ht}" width="${W}" height="${Ht}" font-family="Arial, Tahoma, sans-serif" direction="ltr"><rect width="${W}" height="${Ht}" fill="#fff"/>${head}<rect x="20" y="85" width="860" height="${H - 95}" fill="none" stroke="#b0bec5"/>${o}${t}</svg>`;
  }
  const API = { build, toCSV, sheetSVG, observed };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else g.TraverseReport = API;
})(this);
