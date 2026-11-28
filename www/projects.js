/* projects.js - save / open projects (localStorage) for the coordinates page */
(function () {
  const K = 'tp_projects';
  const get = () => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch (e) { return {}; } };
  const put = o => { try { localStorage.setItem(K, JSON.stringify(o)); return true; } catch (e) { alert('تعذر الحفظ'); return false; } };
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = '<b>📁 المشاريع</b><div class="g g2" style="margin-top:6px"><input id="pn" placeholder="اسم المشروع"><button class="s" id="ps">💾 حفظ</button></div>' +
    '<div class="g g2" style="margin-top:6px"><select id="pl"></select><div class="g g2"><button class="s" id="po">فتح</button><button class="s" id="pd">حذف</button></div></div>';
  $('out').before(card);
  const refresh = sel => { const n = Object.keys(get()); $('pl').innerHTML = n.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('') || '<option value="">— لا يوجد مشاريع —</option>'; if (sel) $('pl').value = sel; };
  $('ps').onclick = () => {
    const n = $('pn').value.trim(); if (!n) return alert('اكتب اسم المشروع');
    const p = get(); p[n] = { type, method: $('meth').value, end: [$('eE').value, $('eN').value, $('eZ').value], rows: [...tb.rows].map(tr => [...tr.querySelectorAll('input')].map(i => i.value)) };
    if (put(p)) refresh(n);
  };
  $('po').onclick = () => {
    const d = get()[$('pl').value]; if (!d) return;
    setType(d.type); $('meth').value = d.method; $('eE').value = d.end[0]; $('eN').value = d.end[1]; $('eZ').value = d.end[2];
    tb.innerHTML = ''; d.rows.forEach(r => addRow(...r)); $('pn').value = $('pl').value; $('out').innerHTML = '';
  };
  $('pd').onclick = () => { const p = get(), k = $('pl').value; if (k && confirm('حذف المشروع "' + k + '"؟')) { delete p[k]; put(p); refresh(); } };
  refresh();
})();
