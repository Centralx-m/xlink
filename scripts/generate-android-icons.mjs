import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve('android/app/src/main/res');
const svg = await readFile('xlink-mark.svg');
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

for (const [density, size] of Object.entries(densities)) {
  const dir = path.join(root, `mipmap-${density}`);
  await mkdir(dir, { recursive: true });
  await sharp(svg).resize(size, size).png().toFile(path.join(dir, 'ic_launcher.png'));
  await sharp(svg).resize(size, size).png().toFile(path.join(dir, 'ic_launcher_round.png'));
  await sharp(svg).resize(Math.round(size * 2.25), Math.round(size * 2.25), { fit: 'contain' })
    .png().toFile(path.join(dir, 'ic_launcher_foreground.png'));
}

const anydpi = path.join(root, 'mipmap-anydpi-v26');
await mkdir(anydpi, { recursive: true });
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>`;
await writeFile(path.join(anydpi, 'ic_launcher.xml'), adaptive);
await writeFile(path.join(anydpi, 'ic_launcher_round.xml'), adaptive);

const values = path.join(root, 'values');
await mkdir(values, { recursive: true });
await writeFile(path.join(values, 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources><color name="ic_launcher_background">#071224</color></resources>`);
console.log('Generated XLink launcher icons for all Android densities.');
