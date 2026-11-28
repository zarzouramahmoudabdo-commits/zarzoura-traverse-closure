/* update.js - 🔄 pull the latest www/ from GitHub into app storage and switch to it (no new APK) */
(function () {
  const OWNER = 'zarzouramahmoudabdo-commits', REPO = 'zarzoura-traverse-closure';
  const C = window.Capacitor, P = C && C.Plugins, native = !!(C && C.isNativePlatform && C.isNativePlatform());
  const btn = document.getElementById('upd'), ver = document.getElementById('ver');
  const toast = m => {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = m; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => { t.style.display = 'none'; }, 5000);
  };
  const api = async p => {
    const r = await fetch('https://api.github.com/repos/' + OWNER + '/' + REPO + p, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    return r.json();
  };
  const current = async () => localStorage.getItem('tp_sha') || await fetch('build.json?' + Date.now()).then(r => r.json()).then(j => j.sha).catch(() => '');
  current().then(s => { if (ver && s) ver.textContent = '· ' + s.slice(0, 7); });
  async function update() {
    btn.disabled = true;
    try {
      toast('جاري الفحص…');
      const sha = (await api('/commits/main')).sha, cur = await current();
      if (sha === cur) return toast('أنت على آخر نسخة ✓');
      if (!native || !P || !P.Filesystem || !P.WebView) return toast('فيه نسخة جديدة (' + sha.slice(0, 7) + ') — التحديث الداخلي بيشتغل جوه الـ APK بس');
      const tree = await api('/git/trees/' + sha + '?recursive=1');
      const files = tree.tree.filter(t => t.type === 'blob' && /^www\/[^/]+\.(html|js|css|svg|json)$/.test(t.path) && t.path !== 'www/build.json').map(t => t.path.slice(4));
      toast('تنزيل ' + files.length + ' ملف…');
      const data = {};
      for (const f of files) {
        const r = await fetch('https://raw.githubusercontent.com/' + OWNER + '/' + REPO + '/' + sha + '/www/' + f);
        if (!r.ok) throw new Error('تعذر تنزيل ' + f);
        data[f] = await r.text();
      }
      data['build.json'] = JSON.stringify({ sha });
      for (const f of Object.keys(data)) await P.Filesystem.writeFile({ path: 'bundle/' + f, data: data[f], directory: 'DATA', encoding: 'utf8', recursive: true });
      const u = await P.Filesystem.getUri({ path: 'bundle', directory: 'DATA' });
      localStorage.setItem('tp_sha', sha);
      await P.WebView.setServerBasePath({ path: u.uri.replace(/^file:\/\//, '') });
      await P.WebView.persistServerBasePath();
      toast('تم التحديث ✓');
    } catch (e) { toast('⚠ ' + ((e && e.message) || e)); }
    finally { btn.disabled = false; }
  }
  if (btn) btn.onclick = update;
})();
