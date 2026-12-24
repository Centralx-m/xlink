import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'esbuild';

const root = process.cwd();
const web = path.join(root, 'www');
const pages = ['index', 'login', 'register'];

for (const page of pages) {
  const htmlPath = path.join(web, page + '.html');
  let html = await readFile(htmlPath, 'utf8');
  const modulePattern = /<script\\b(?=[^>]*type=["']module["'])[^>]*>([\\s\\S]*?)<\\/script>/i;
  const match = html.match(modulePattern);
  if (!match) throw new Error('Missing inline module entry in ' + page + '.html');

  const entry = match[1].trim();
  const outfile = path.join(web, 'js', page + '.bundle.js');
  await build({
    stdin: {
      contents: entry,
      resolveDir: root,
      sourcefile: page + '.entry.js',
      loader: 'js'
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['chrome80'],
    outfile,
    logLevel: 'info'
  });

  html = html.replace(/<script\\b(?=[^>]*type=["']importmap["'])[^>]*>[\\s\\S]*?<\\/script>\\s*/i, '');
  html = html.replace(modulePattern, '<script type="module" src="js/' + page + '.bundle.js"></script>');
  await writeFile(htmlPath, html);
  console.log('Bundled Android entry point: ' + page);
}
