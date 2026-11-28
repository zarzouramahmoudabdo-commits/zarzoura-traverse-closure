/* coord.js - close a traverse from COORDINATES (start fixed, error distributed) */
(function (g) {
  'use strict';
  const fin = Number.isFinite;
  function adjust(inp) {
    const R = inp.rows, n = R.length, type = inp.type, method = inp.method || 'bowditch';
    if (type !== 'loop' && type !== 'connecting') throw new Error('type must be loop | connecting');
    if (n < (type === 'loop' ? 4 : 3)) throw new Error(type === 'loop' ? 'المقفول محتاج 4 صفوف على الأقل (بما فيها صف الإقفال)' : 'المربوط محتاج 3 نقط على الأقل');
    R.forEach((r, i) => { if (!fin(r.E) || !fin(r.N)) throw new Error('إحداثيات ناقصة في الصف ' + (i + 1)); });
    if (type === 'connecting' && !(inp.end && fin(inp.end.E) && fin(inp.end.N))) throw new Error('أدخل إحداثيات النقطة النهائية المعلومة');
    const S = R[0], L = R[n - 1], T = type === 'loop' ? S : inp.end;
    const D = [0];
    for (let i = 1; i < n; i++) D[i] = D[i - 1] + Math.hypot(R[i].E - R[i - 1].E, R[i].N - R[i - 1].N);
    const tot = D[n - 1]; if (!(tot > 0)) throw new Error('المسافة الكلية صفر');
    const fE = L.E - T.E, fN = L.N - T.N, lin = Math.hypot(fE, fN);
    const hasZ = R.every(r => fin(r.Z)) && fin(T.Z), fZ = hasZ ? L.Z - T.Z : 0;
    let af, extra = null;
    if (method === 'rs' && type === 'connecting') {
      const a = L.E - S.E, b = L.N - S.N, c = T.E - S.E, d = T.N - S.N, q = a * a + b * b;
      if (!q) throw new Error('نقطة البداية والنهاية متطابقتين');
      const zr = (c * a + d * b) / q, zi = (d * a - c * b) / q;
      af = R.map(r => { const x = r.E - S.E, y = r.N - S.N; return { E: S.E + zr * x - zi * y, N: S.N + zr * y + zi * x }; });
      extra = { rotSec: -Math.atan2(zi, zr) * 206264.806, scalePpm: (Math.hypot(zr, zi) - 1) * 1e6 };
    } else af = R.map((r, i) => ({ E: r.E - fE * D[i] / tot, N: r.N - fN * D[i] / tot }));
    const aZ = i => (hasZ ? R[i].Z - fZ * D[i] / tot : null), nm = i => R[i].name || 'P' + (i + 1);
    const mk = (no, name, r, a, z, note) => ({ no, name, bE: r.E, bN: r.N, aE: a.E, aN: a.N, dE: (a.E - r.E) * 1000, dN: (a.N - r.N) * 1000,
      bZ: hasZ ? r.Z : null, aZ: z, dZ: hasZ ? (z - r.Z) * 1000 : null, note });
    const cnt = type === 'loop' ? n - 1 : n, rows = [];
    for (let i = 0; i < cnt; i++) rows.push(mk(i + 1, nm(i), R[i], af[i], aZ(i), i === 0 || (type === 'connecting' && i === n - 1) ? 'ثابتة' : ''));
    if (type === 'loop') rows.push(mk(1, nm(0) + ' (إقفال)', R[n - 1], af[n - 1], aZ(n - 1), 'إقفال'));
    return {
      rows, hasZ, perimeter: tot, extra, warn: warnMsg(R, lin, tot, type), fZmm: hasZ ? fZ * 1000 : null,
      meta: { type, method, angular: null, linear: { fE, fN, misclosure: lin, ratio: lin > 0 ? Math.round(tot / lin) : null },
        label: method === 'rs' && type === 'connecting' ? 'دوران + مقياس' : 'Bowditch' }
    };
  }
  function warnMsg(R, lin, tot, type) {
    const n = R.length; let w = '';
    if (type === 'loop' && R[n - 1].E === R[0].E && R[n - 1].N === R[0].N) w = 'آخر صف نسخة طبق الأصل من الأول، فالخطأ صفر بالتعريف. لازم تدخل قياس الرجوع الفعلي للنقطة الأولى (سجل تاني في الـ SDR). ';
    if (n > 1 && R[n - 1].E === R[n - 2].E && R[n - 1].N === R[n - 2].N) w = 'آخر صفين ليهم نفس الإحداثيات — غالبًا نقطة ناقصة أو مكررة. ';
    if (lin > 0.01 * tot) w += 'الخطأ كبير جدًا (' + lin.toFixed(2) + ' م من ' + tot.toFixed(1) + ' م). ' + (type === 'loop' ? 'في المقفول لازم آخر صف يكون إحداثيات النقطة الأولى لما رجعت لها (الإقفال)، مش نقطة جديدة.' : 'راجع إحداثيات النقطة النهائية المعلومة وآخر صف.');
    return w;
  }
  function toCSV(p) {
    const z = p.hasZ, h = 'No,Name,E_before,N_before,E_after,N_after,dE_mm,dN_mm' + (z ? ',Z_before,Z_after,dZ_mm' : '');
    return '\ufeff' + [h].concat(p.rows.map(r => [r.no, r.name, r.bE.toFixed(3), r.bN.toFixed(3), r.aE.toFixed(3), r.aN.toFixed(3), r.dE.toFixed(1), r.dN.toFixed(1)]
      .concat(z ? [r.bZ.toFixed(3), r.aZ.toFixed(3), r.dZ.toFixed(1)] : []).join(','))).join('\n');
  }
  function parseCSV(t) {
    const out = [];
    t.split(/\r?\n/).forEach(l => {
      const c = l.split(/[,;\t]/).map(s => s.trim());
      if (c.length >= 3 && /^-?\d+(\.\d+)?$/.test(c[1]) && /^-?\d+(\.\d+)?$/.test(c[2])) out.push({ name: c[0], E: +c[1], N: +c[2], Z: c[3] !== undefined && c[3] !== '' ? +c[3] : NaN });
    });
    return out;
  }
  const API = { adjust, toCSV, parseCSV };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else g.TraverseCoord = API;
})(this);
