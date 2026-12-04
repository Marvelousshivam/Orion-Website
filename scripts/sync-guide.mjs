// Copies the app's user guide (Orion/docs/ORION_USER_GUIDE.md and its images) into the
// site and adapts it for the web: image paths point at /guide/images, the mermaid block
// becomes a <pre class="mermaid"> the page renders, and the Contents list is dropped
// because the page has its own sidebar. The copies are committed, so CI (which has no
// app checkout) builds from them; locally they refresh whenever the app repo sits next
// to this one, or ORION_GUIDE points at the .md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = process.env.ORION_GUIDE || path.resolve(root, '../Orion/docs/ORION_USER_GUIDE.md');
const outMd = path.join(root, 'src/guide/guide.md');
const outImg = path.join(root, 'public/guide/images');

if (!fs.existsSync(src)) {
  console.log(`[guide] ${path.relative(root, src)} not found; using the committed copy.`);
  process.exit(0);
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let md = fs.readFileSync(src, 'utf8').replace(/\r\n/g, '\n');

md = md
  // relative image/video paths → served from /guide/images
  .replace(/(src|href)="(?:\.\/)?images\//g, '$1="/guide/images/')
  .replace(/\]\((?:\.\/)?images\//g, '](/guide/images/')
  // mermaid fences → a block the page renders on the client
  .replace(/```mermaid\n([\s\S]*?)```/g, (_, code) => `<pre class="mermaid">${esc(code.trimEnd())}</pre>`)
  // the in-file Contents list (the page has a sidebar)
  .replace(/\n## Contents\n[\s\S]*?\n---\n/, '\n')
  // the page sets its own <h1>
  .replace(/^# .*\n/m, '');

fs.mkdirSync(path.dirname(outMd), { recursive: true });
fs.writeFileSync(outMd, md);

const imgDir = path.join(path.dirname(src), 'images');
fs.rmSync(outImg, { recursive: true, force: true });
fs.mkdirSync(outImg, { recursive: true });
let n = 0;
if (fs.existsSync(imgDir)) {
  for (const f of fs.readdirSync(imgDir)) {
    if (/\.(png|jpe?g|gif|webp|svg|mp4|webm)$/i.test(f)) {
      fs.copyFileSync(path.join(imgDir, f), path.join(outImg, f));
      n++;
    }
  }
}
console.log(`[guide] synced ${path.basename(src)} and ${n} media files.`);
