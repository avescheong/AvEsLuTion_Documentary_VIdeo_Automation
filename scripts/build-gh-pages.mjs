import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SITE_DIR = path.join(ROOT_DIR, 'site');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PAGES_DIR = path.join(ROOT_DIR, 'dist-pages');
const STUDIO_SUBDIR = path.join(PAGES_DIR, 'studio');

function countFiles(dir) {
  let total = 0;
  let bytes = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = countFiles(abs);
      total += sub.total;
      bytes += sub.bytes;
    } else {
      total += 1;
      bytes += fs.statSync(abs).size;
    }
  }
  return { total, bytes };
}

function main() {
  const viteCliPath = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!fs.existsSync(viteCliPath)) {
    throw new Error('Vite is not installed. Run "bun install" first.');
  }
  if (!fs.existsSync(path.join(SITE_DIR, 'index.html'))) {
    throw new Error(`Missing product landing page at ${path.join(SITE_DIR, 'index.html')}.`);
  }

  console.log('1/3 Building Documentary Studio app with Vite (--base=./)...');
  execFileSync(process.execPath, [viteCliPath, 'build', '--base=./'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });

  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error(`Expected ${path.join(DIST_DIR, 'index.html')} after Vite build.`);
  }

  console.log('2/3 Assembling dist-pages/ (product showcase + /studio/ app)...');
  fs.rmSync(PAGES_DIR, { recursive: true, force: true });
  fs.mkdirSync(PAGES_DIR, { recursive: true });
  fs.cpSync(SITE_DIR, PAGES_DIR, { recursive: true, force: true });

  fs.mkdirSync(STUDIO_SUBDIR, { recursive: true });
  fs.cpSync(DIST_DIR, STUDIO_SUBDIR, { recursive: true, force: true });

  console.log('3/3 Writing .nojekyll and verifying bundle layout...');
  fs.writeFileSync(path.join(PAGES_DIR, '.nojekyll'), '', 'utf8');

  const stats = countFiles(PAGES_DIR);
  console.log('');
  console.log('GitHub Pages bundle built successfully:');
  console.log(`  Output : ${PAGES_DIR}`);
  console.log(`  Landing: ${path.join(PAGES_DIR, 'index.html')}`);
  console.log(`  Studio : ${path.join(STUDIO_SUBDIR, 'index.html')}`);
  console.log(`  Files  : ${stats.total} files (${(stats.bytes / 1024).toFixed(1)} KB uncompressed)`);
}

main();
