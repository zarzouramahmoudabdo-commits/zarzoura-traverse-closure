/* share.js - save/share files: native share sheet inside the APK, download in the browser */
(function () {
  window.dl = async function (name, text, mime) {
    const C = window.Capacitor, P = C && C.Plugins;
    if (C && C.isNativePlatform && C.isNativePlatform() && P && P.Filesystem && P.Share) {
      try {
        const w = await P.Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
        await P.Share.share({ title: name, url: w.uri, dialogTitle: 'حفظ / مشاركة ' + name });
      } catch (e) { if (!/cancel/i.test(String(e && e.message))) alert('تعذر الحفظ: ' + ((e && e.message) || e)); }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  };
})();
