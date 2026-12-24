import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const res = path.resolve('android/app/src/main/res');
const drawable = path.join(res, 'drawable');
const anydpi = path.join(res, 'mipmap-anydpi');
const adaptive = path.join(res, 'mipmap-anydpi-v26');
const values = path.join(res, 'values');
for (const dir of [drawable, anydpi, adaptive, values]) await mkdir(dir, { recursive: true });

const vector = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="128" android:viewportHeight="128">
    <path android:fillColor="#071224" android:pathData="M64,4a60,60 0,1 0,0 120a60,60 0,1 0,0 -120"/>
    <path android:strokeColor="#D8AD52" android:strokeWidth="3" android:fillColor="#102844"
        android:pathData="M64,10a54,54 0,1 0,0 108a54,54 0,1 0,0 -108"/>
    <path android:strokeColor="#35A8F5" android:strokeWidth="1.5" android:fillColor="#00000000"
        android:pathData="M64,18a46,46 0,1 0,0 92a46,46 0,1 0,0 -92 M64,18c-17,15 -17,77 0,92 M64,18c17,15 17,77 0,92 M20,64h88 M27,43h74 M27,85h74"/>
    <path android:fillColor="#D8AD52" android:pathData="M12,48c17,-1 29,-10 39,-24l11,22 6,-18 9,18 11,-22c9,14 21,23 38,24c-15,6 -25,14 -33,24c-10,-6 -19,-9 -29,-9s-19,3 -29,9C37,62 27,54 12,48z"/>
    <path android:fillColor="#E8EEF5" android:pathData="M42,54c8,-12 16,-17 25,-17c12,0 21,6 27,17l-11,18 -18,10 -17,-10z"/>
    <path android:fillColor="#E3B64F" android:pathData="M74,50c12,-7 23,-5 31,2l-18,8 -13,-2z"/>
    <path android:fillColor="#071224" android:pathData="M70,49a3,3 0,1 0,6 0a3,3 0,1 0,-6 0"/>
    <path android:fillColor="#D8AD52" android:pathData="M64,73l21,13 -21,25 -21,-25z"/>
    <path android:strokeColor="#F8E3A5" android:strokeWidth="5" android:strokeLineCap="round" android:fillColor="#00000000" android:pathData="M53,83l22,22 M75,83l-22,22"/>
    <path android:strokeColor="#D8AD52" android:strokeWidth="2.5" android:fillColor="#00000000" android:pathData="M19,96q45,20 90,0"/>
</vector>`;
await writeFile(path.join(drawable, 'xlink_launcher_foreground.xml'), vector);
await writeFile(path.join(anydpi, 'ic_launcher.xml'), vector);
await writeFile(path.join(anydpi, 'ic_launcher_round.xml'), vector);

const adaptiveIcon = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@drawable/xlink_launcher_foreground"/>
</adaptive-icon>`;
await writeFile(path.join(adaptive, 'ic_launcher.xml'), adaptiveIcon);
await writeFile(path.join(adaptive, 'ic_launcher_round.xml'), adaptiveIcon);
await writeFile(path.join(values, 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<resources><color name="ic_launcher_background">#071224</color></resources>`);
console.log('Generated native vector and adaptive XLink launcher icons.');
