import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'www');
const excluded = new Set([
  '.git', '.github', '.vercel', 'node_modules', 'android', 'www',
  'dist', 'build', '.next', '.idea', '.vscode'
]);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

async function copyDirectory(source, destination) {
  await mkdir(destination, { recursive: true });
  for (const entry of await readdir(source, { withFileTypes: true })) {
    if (excluded.has(entry.name)) continue;
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      await copyDirectory(from, to);
    } else if (entry.isFile()) {
      await cp(from, to);
    }
  }
}

for (const entry of await readdir(root, { withFileTypes: true })) {
  if (excluded.has(entry.name) || entry.name === 'scripts') continue;
  const from = path.join(root, entry.name);
  const to = path.join(output, entry.name);
  if (entry.isDirectory()) await copyDirectory(from, to);
  else if (entry.isFile()) await cp(from, to);
}

console.log('XLink web assets prepared in www/');
