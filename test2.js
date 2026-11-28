const fs = require('fs'), T = require('./www/engine.js'), R = require('./www/report.js');
const inp = {"type":"loop","names":["A","B","C","D","E"],"start":{"E":1000,"N":1000},"azStart":"85.0942","angles":["91.5418","126.5152","101.0821","103.1056","116.5427"],"dists":[120.936,112.759,123.666,125.421,121.743]};
const res = T.adjust(inp), pack = R.build(inp, res, 'bowditch');
console.log('No  Name        E_before    N_before     E_after     N_after    dE(mm) dN(mm)');
pack.rows.forEach(r => console.log(String(r.no).padEnd(3), r.name.padEnd(10), r.bE.toFixed(3).padStart(11), r.bN.toFixed(3).padStart(11), r.aE.toFixed(3).padStart(11), r.aN.toFixed(3).padStart(11), r.dE.toFixed(1).padStart(7), r.dN.toFixed(1).padStart(7), r.note));
fs.writeFileSync('sheet.svg', R.sheetSVG(pack, 'لوحة تقفيل ترافيرس'));
fs.writeFileSync('table.csv', R.toCSV(pack.rows));
console.log('\nSaved: sheet.svg + table.csv');
