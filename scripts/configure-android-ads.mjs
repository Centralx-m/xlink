import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const appId = 'ca-app-pub-1321753983972308~9290005848';
const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
const stringsPath = path.join('android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');

let manifest = await readFile(manifestPath, 'utf8');
const metadata = '<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="@string/admob_app_id" />';
if (!manifest.includes('com.google.android.gms.ads.APPLICATION_ID')) {
  if (!manifest.includes('<application')) throw new Error('Android application element not found.');
  manifest = manifest.replace('<application', '    ' + metadata + '\n    <application');
}
await writeFile(manifestPath, manifest);

await mkdir(path.dirname(stringsPath), { recursive: true });
let strings;
try {
  strings = await readFile(stringsPath, 'utf8');
} catch {
  strings = '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n';
}
const value = '<string name="admob_app_id">' + appId + '</string>';
if (strings.includes('name="admob_app_id"')) {
  strings = strings.replace(/<string name="admob_app_id">[\\s\\S]*?<\\/string>/, value);
} else {
  strings = strings.replace('</resources>', '    ' + value + '\n</resources>');
}
await writeFile(stringsPath, strings);
console.log('Google AdMob application ID configured in Android.');
