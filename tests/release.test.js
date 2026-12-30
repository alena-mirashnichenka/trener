import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { release, swHead } from '../tools/release.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('список файлов для работы без интернета свежий (иначе: npm run release)', () => {
  assert.ok(read('sw.js').includes(swHead(release())));
});

test('все подключённые файлы попадают в память телефона', () => {
  const { files } = release();
  for (const f of files.filter((x) => x.endsWith('.js'))) {
    for (const [, path] of read(f).matchAll(/from '(\.[^']+)'/g)) {
      const full = new URL(path, `http://x/${f}`).pathname.slice(1);
      assert.ok(files.includes(full), `${f} -> ${path}`);
    }
  }
  for (const [, path] of read('index.html').matchAll(/(?:href|src)="([a-z][^":]*)"/g)) assert.ok(files.includes(path), path);
  for (const { src } of JSON.parse(read('manifest.webmanifest')).icons) assert.ok(files.includes(src), src);
});

test('в открытом коде нет личных данных', () => {
  const { files } = release();
  for (const f of [...files.filter((x) => !x.endsWith('.png')), 'sw.js']) {
    assert.ok(!/[\w.]+@[\w-]+\.[a-z]{2,}/i.test(read(f)), `почта в ${f}`);
    assert.ok(!/C:[\\/]Users/i.test(read(f)), `путь в ${f}`);
  }
});
