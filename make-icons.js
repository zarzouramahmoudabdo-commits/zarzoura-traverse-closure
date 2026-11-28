// SVG -> PNG for @capacitor/assets (run in CI before "assets generate")
const sharp = require('sharp'), fs = require('fs');
(async () => {
  for (const n of ['icon-foreground', 'icon-background']) {
    await sharp(fs.readFileSync(`assets/${n}.svg`), { density: 300 }).resize(1024, 1024).png().toFile(`assets/${n}.png`);
  }
  await sharp(fs.readFileSync('www/icon.svg'), { density: 300 }).resize(1024, 1024).png().toFile('assets/icon-only.png');
  console.log('ICONS_OK');
})();
