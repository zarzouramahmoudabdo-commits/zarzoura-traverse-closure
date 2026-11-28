const T = require('./www/engine.js');
const cases = {
 'Loop (مقفول)': {"type":"loop","names":["A","B","C","D","E"],"start":{"E":1000,"N":1000},"azStart":"85.0942","angles":["91.5418","126.5152","101.0821","103.1056","116.5427"],"dists":[120.936,112.759,123.666,125.421,121.743]},
 'Connecting (مربوط)': {"type":"connecting","names":["T1","T2","T3","T4","T5"],"start":{"E":500,"N":500},"end":{"E":790,"N":640},"azStart":"45.0000","azEnd":"33.4124","angles":["191.1839","199.3916","149.0216","212.2812","136.1306"],"dists":[72.114,82.464,84.847,92.198]},
 'Open (مفتوح)': {"type":"open","names":["T1","T2","T3","T4"],"start":{"E":500,"N":500},"azStart":"45.0000","angles":["191.1839","199.3916","149.0216"],"dists":[72.114,82.464,84.847]}
};
const f = (x, p = 3) => x.toFixed(p);
for (const [title, inp] of Object.entries(cases)) {
  const r = T.adjust(inp);
  console.log('\n=== ' + title + ' ===');
  if (r.type !== 'open') {
    console.log('Angular misclosure:', f(r.angular.misclosureSec, 1) + '"', '(tol ' + f(r.angular.toleranceSec, 1) + '")', r.angular.ok ? 'OK' : 'FAIL', r.mode || '');
    console.log('Linear misclosure:', f(r.linear.misclosure), 'm  precision 1:' + r.linear.ratio);
    console.log('LS: sigma0=' + (r.ls.sigma0 ? f(r.ls.sigma0, 2) : '-') + ' dof=' + r.ls.dof + ' iter=' + r.ls.iterations);
  }
  console.log('Stn   Bowditch E / N          LS E / N              diff(mm)  sE/sN(mm)');
  r.bowditch.forEach((b, i) => {
    const l = r.ls.stations[i], c = r.compare[i];
    console.log(b.name.padEnd(4), f(b.E) + ' / ' + f(b.N), ' ', f(l.E) + ' / ' + f(l.N), ' ', f(c.d_mm, 1).padStart(6), ' ', f(l.sE_mm, 1) + '/' + f(l.sN_mm, 1));
  });
}
