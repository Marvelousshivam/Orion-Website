/**
 * Docs edits made in admin.php (no rebuild needed): a banner above the docs, a note at the top
 * of any chapter, and text fixes (find → replace) across the page. Fetched once after load.
 * Notes are plain text with a little markup: blank line = new paragraph, "- " = bullet,
 * **bold**, and [text](https://link). Everything else is escaped.
 */
import { DEFAULT_SETUPS_API } from '../data/site';

const API = (import.meta.env.PUBLIC_SETUPS_API || DEFAULT_SETUPS_API).replace(/\/+$/, '');

interface DocsEdits {
  banner?: { text?: string; tone?: string };
  notes?: Record<string, string>;
  fixes?: { find: string; replace: string }[];
  /** Text edits from the admin's guide editor: chapter, the text as built, the new text. */
  edits?: { c: string; o: string; t: string }[];
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function inline(s: string): string {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*|#[^\s)]*)\)/g, '<a href="$2" rel="noopener">$1</a>');
}

function markup(text: string): string {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split('\n');
      if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
        return '<ul>' + lines.map((l) => `<li>${inline(l.replace(/^\s*[-•]\s+/, ''))}</li>`).join('') + '</ul>';
      }
      return `<p>${lines.map(inline).join('<br>')}</p>`;
    })
    .join('');
}

function applyFixes(root: HTMLElement, fixes: { find: string; replace: string }[]) {
  if (!fixes.length) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest('script,style,textarea,[data-docs-edit]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const n of nodes) {
    let t = n.data;
    for (const f of fixes) if (f.find && t.includes(f.find)) t = t.split(f.find).join(f.replace ?? '');
    if (t !== n.data) n.data = t;
  }
}

const BLOCKS = 'h2,h3,h4,p,li,dt,dd,td,th';
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Same blocks as the admin lists (lib.php docs_blocks): the ones holding no other block. */
function applyEdits(edits: { c: string; o: string; t: string }[]) {
  const byChapter = new Map<string, Map<string, string>>();
  for (const e of edits) {
    if (!byChapter.has(e.c)) byChapter.set(e.c, new Map());
    byChapter.get(e.c)!.set(norm(e.o), e.t);
  }
  for (const [id, map] of byChapter) {
    const sec = document.getElementById(id);
    if (!sec) continue;
    sec.querySelectorAll<HTMLElement>(BLOCKS).forEach((el) => {
      if (el.querySelector(BLOCKS) || el.closest('[data-docs-edit]')) return;
      const t = map.get(norm(el.textContent || ''));
      if (t !== undefined) el.innerHTML = inline(t);
    });
  }
}

function apply(d: DocsEdits) {
  const main = document.querySelector<HTMLElement>('#main-content');
  if (!main) return;
  applyEdits(d.edits || []);
  applyFixes(main, d.fixes || []);
  const banner = d.banner?.text?.trim();
  if (banner) {
    const el = document.createElement('aside');
    el.className = `docs-edit-banner tone-${(d.banner?.tone || 'info').replace(/[^a-z]/g, '')}`;
    el.dataset.docsEdit = '';
    el.setAttribute('role', 'note');
    el.innerHTML = markup(banner);
    (main.querySelector('.doc-sec')?.parentElement ?? main).prepend(el);
  }
  for (const [id, text] of Object.entries(d.notes || {})) {
    if (!text?.trim()) continue;
    const sec = document.getElementById(id);
    const head = sec?.querySelector('.sec-head');
    if (!sec || !head) continue;
    const el = document.createElement('div');
    el.className = 'docs-edit-note';
    el.dataset.docsEdit = '';
    el.innerHTML = markup(text);
    head.after(el);
  }
}

export function initDocsOverrides() {
  const run = () =>
    fetch(`${API}/docs.php`, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: DocsEdits | null) => d && apply(d))
      .catch(() => {});
  const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 1500 });
  else setTimeout(run, 400);
}
