/* incoming.js - open SDR / CSV files (shared from other apps or picked) and choose traverse points */
(function () {
  const num = v => v !== undefined && v !== '' && isFinite(v);
  function parseSDR(t) {
    const pts = [];
    t.split(/\r?\n/).forEach(l => {
      if (l.slice(0, 2) !== '08') return;
      const k = l.slice(4).trim().split(/\s+/);
      if (k.length >= 3 && num(k[1]) && num(k[2])) pts.push({ name: k[0], N: +k[1], E: +k[2], Z: num(k[3]) ? +k[3] : NaN });
    });
    return pts;
  }
  function parse(name, text) {
    const sdr = parseSDR(text);
    if (sdr.length) return { pts: sdr, kind: 'SDR' };
    return { pts: TraverseCoord.parseCSV(text), kind: 'CSV' };
  }
  function open(name, text) {
    const { pts, kind } = parse(name, text);
    const old = document.getElementById('inbox'); if (old) old.remove();
    const c = document.createElement('div'); c.className = 'card'; c.id = 'inbox';
    if (!pts.length) { c.innerHTML = '<b>📥 ' + esc(name) + '</b><div class="bad">مفيش نقط اتعرفت في الملف (المدعوم: SDR، أو CSV بالشكل الاسم,E,N,Z)</div>'; $('out').before(c); return; }
    const cnt = {}; pts.forEach(p => { cnt[p.name] = (cnt[p.name] || 0) + 1; });
    const sel = [];
    c.innerHTML = '<b>📥 ' + esc(name) + '</b> — ' + pts.length + ' نقطة (' + kind + ')<div class="h">اضغط على النقط بالترتيب اللي عايزه في الترافيرس</div>' +
      (kind === 'CSV' ? '<label><input type="checkbox" id="ibs" style="width:auto"> الأعمدة بترتيب الاسم,N,E,Z (بدل E,N)</label>' : '') +
      '<input id="ibf" placeholder="بحث بالاسم" style="margin:6px 0"><div class="w" style="max-height:260px;overflow:auto"><table id="ibt"><tr><th>ترتيب</th><th>النقطة</th><th>سجل</th><th>E</th><th>N</th><th>Z</th></tr>' +
      pts.map((p, i) => '<tr data-i="' + i + '"><td class="o"></td><td>' + esc(p.name) + (cnt[p.name] > 1 ? ' ⚠ مكررة' : '') + '</td><td>' + (i + 1) + '</td><td>' + p.E + '</td><td>' + p.N + '</td><td>' + (isNaN(p.Z) ? '' : p.Z) + '</td></tr>').join('') +
      '</table></div><div class="g g3" style="margin-top:6px"><button class="s" id="ib2">مسح التحديد</button><button class="s" id="ib4">إغلاق</button><button id="ib3">إضافة للجدول</button></div>';
    $('out').before(c);
    const paint = () => c.querySelectorAll('#ibt tr[data-i]').forEach(tr => { const k = sel.indexOf(+tr.dataset.i); tr.querySelector('.o').textContent = k < 0 ? '' : k + 1; tr.style.background = k < 0 ? '' : '#1565c033'; });
    c.querySelectorAll('#ibt tr[data-i]').forEach(tr => tr.onclick = () => { const i = +tr.dataset.i, k = sel.indexOf(i); if (k < 0) sel.push(i); else sel.splice(k, 1); paint(); });
    $('ibf').oninput = e => c.querySelectorAll('#ibt tr[data-i]').forEach(tr => { tr.style.display = tr.cells[1].textContent.toLowerCase().includes(e.target.value.toLowerCase()) ? '' : 'none'; });
    $('ib2').onclick = () => { sel.length = 0; paint(); };
    $('ib4').onclick = () => c.remove();
    $('ib3').onclick = () => {
      if (!sel.length) return alert('اختار النقط الأول');
      const swap = $('ibs') && $('ibs').checked; tb.innerHTML = '';
      sel.forEach(i => { const p = pts[i]; addRow(p.name, swap ? p.N : p.E, swap ? p.E : p.N, isNaN(p.Z) ? '' : p.Z); });
      $('out').innerHTML = ''; c.remove();
    };
    if (c.scrollIntoView) c.scrollIntoView();
  }
  window.TPIncoming = { open, parse };
  $('imp').onchange = async e => { const f = e.target.files[0]; if (f) open(f.name, await f.text()); e.target.value = ''; };
  const FI = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.FileIntent;
  if (FI) {
    const take = async () => { try { const r = await FI.getPending(); if (r && r.text) open(r.name || 'ملف', r.text); } catch (e) { } };
    FI.addListener('fileReceived', take); take();
  }
})();
