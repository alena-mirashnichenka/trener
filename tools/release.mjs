// Перед публикацией: записывает в sw.js список файлов приложения и новую версию.
// npm run release, а тест проверяет, что это не забыли сделать.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const walk = (dir) => readdirSync(root + dir, { withFileTypes: true })
  .flatMap((f) => (f.isDirectory() ? walk(`${dir}/${f.name}`) : [`${dir}/${f.name}`]));

export function release() {
  const files = ['index.html', 'manifest.webmanifest', ...['css', 'icons', 'js'].flatMap(walk)].sort();
  const hash = createHash('sha256');
  for (const f of files) {
    const body = readFileSync(root + f);
    // Переводы строк на разных компьютерах отличаются, на версию это влиять не должно.
    hash.update(f).update(f.endsWith('.png') ? body : body.toString().replace(/\r\n/g, '\n'));
  }
  return { files, version: hash.digest('hex').slice(0, 12) };
}

export const swHead = ({ files, version }) =>
  `const VERSION = '${version}';\nconst FILES = ${JSON.stringify(files, null, 2).replace(/"/g, "'")};\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const now = release();
  const sw = readFileSync(`${root}sw.js`, 'utf8').replace(/\r\n/g, '\n');
  writeFileSync(`${root}sw.js`, sw.replace(/const VERSION = [\s\S]*?\];\n/, () => swHead(now)));
  console.log(now.version, now.files.length);
}
