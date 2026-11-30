// Mechanical project rules as checks, so a review does not have to remember them
// (CODING_STANDARDS.md holds the judgement rules; what a machine can decide lives here).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

function filesUnder(dir, extensions) {
  const found = [];
  for (const name of readdirSync(join(root, dir))) {
    const path = join(dir, name);
    if (statSync(join(root, path)).isDirectory()) found.push(...filesUnder(path, extensions));
    else if (extensions.some((ext) => name.endsWith(ext))) found.push(path);
  }
  return found;
}

/** Lines that match and are not comment lines, as "path:line" strings. */
function codeHits(paths, pattern) {
  const out = [];
  for (const path of paths) {
    readFileSync(join(root, path), 'utf8').split('\n').forEach((line, i) => {
      const trimmed = line.trim();
      const comment = trimmed.startsWith('#') || trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*');
      if (!comment && pattern.test(line)) out.push(`${path}:${i + 1}`);
    });
  }
  return out;
}

test('the modules at the bottom of the graph import nothing', () => {
  // An import here is the sign that the cut between computing and drawing is broken.
  const leaves = ['store.mjs', 'hexmap.mjs', 'i18n.mjs', 'answer.mjs'].map((name) => join('public/colony', name));
  assert.deepEqual(codeHits(leaves, /^\s*import\b|\bimport\s*\(|^\s*export\s.*\sfrom\s/), []);
});

test('no script or server code stops a process by its name', () => {
  // A server is stopped by its port and PID; matching by name has hit other sessions' servers.
  const paths = [...filesUnder('scripts', ['.sh', '.mjs']), ...filesUnder('src', ['.mjs']), ...filesUnder('hooks', ['.sh'])];
  assert.deepEqual(codeHits(paths, /\bpkill\b|\bkillall\b/), []);
});
