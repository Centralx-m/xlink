import { build } from 'esbuild';

await build({
  entryPoints: ['js/admob.js'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2020'],
  outfile: 'www/js/admob.bundle.js',
  logLevel: 'info'
});

console.log('XLink AdMob bridge bundled for Capacitor.');
