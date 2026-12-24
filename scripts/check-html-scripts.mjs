import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const files = [
  'index.html',
  'login.html',
  'register.html',
  'components/header.html',
  'components/sidebar.html',
  'components/main-content.html',
  'components/chat-view.html',
  'components/group-management.html',
  'components/call.html'
];
let failures = 0;
for (const file of files) {
  let html;
  try { html = readFileSync(file, 'utf8'); }
  catch (error) { console.error(file + ': ' + error.message); failures++; continue; }
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (let index = 0; index < scripts.length; index++) {
    const attributes = scripts[index][1] || '';
    const source = scripts[index][2] || '';
    if (attributes.includes('type="importmap"') || attributes.includes("type='importmap'")) continue;
    const isModule = /type\s*=\s*["']module["']/i.test(attributes);
    const args = isModule ? ['--input-type=module', '--check'] : ['--check'];
    const result = spawnSync(process.execPath, args, { input: source, encoding: 'utf8' });
    if (result.status !== 0) {
      failures++;
      console.error('Syntax error in ' + file + ' script #' + (index + 1) + ':');
      console.error(result.stderr || result.stdout);
    }
  }
}
if (failures) process.exit(1);
console.log('HTML inline script syntax checks passed.');
