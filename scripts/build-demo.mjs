import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'backend/src/main/resources/static');
const output = path.join(root, 'dist');
await mkdir(output, { recursive: true });
const html = (await readFile(path.join(source, 'index.html'), 'utf8'))
  .replace('name="nivas-mode" content="api"', 'name="nivas-mode" content="demo"')
  .replace('<span>Made for a place you call home.</span>', '<span>Interactive demo · Sample data and changes stay in this browser.</span>');
if (!html.includes('name="nivas-mode" content="demo"')) throw new Error('Missing explicit demo configuration.');
await writeFile(path.join(output, 'index.html'), html);
for (const file of ['styles.css', 'app.js']) await copyFile(path.join(source, file), path.join(output, file));
console.log('Built browser-local demo in dist/. The Java application retains API mode.');
