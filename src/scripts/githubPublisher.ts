export interface SetupUploadFile {
  relativePath: string;
  bytes: Uint8Array;
}

export interface GitHubPublishOptions {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  slug: string;
  title: string;
  files: SetupUploadFile[];
  onProgress?: (step: string) => void;
}

export interface GitHubPublishResult {
  commitSha: string;
  commitUrl: string;
  actionsUrl: string;
  setupFolderUrl: string;
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function ghRequest<T>(url: string, token: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`GitHub API ${res.status}: ${errText || res.statusText}`);
  }
  return (await res.json()) as T;
}

/**
 * Publishes an entire setup folder (post.md, *.orion, screenshots) in ONE atomic GitHub commit
 * using GitHub's Git Data API (blobs -> tree -> commit -> update ref).
 */
export async function publishSetupToGitHub(opts: GitHubPublishOptions): Promise<GitHubPublishResult> {
  const base = `https://api.github.com/repos/${encodeURIComponent(opts.owner)}/${encodeURIComponent(opts.repo)}`;
  const refPath = `heads/${opts.branch}`;

  opts.onProgress?.(`Reading ${opts.branch} head commit...`);
  const refData = await ghRequest<{ object: { sha: string } }>(`${base}/git/ref/${refPath}`, opts.token);
  const headCommitSha = refData.object.sha;

  const commitData = await ghRequest<{ tree: { sha: string } }>(`${base}/git/commits/${headCommitSha}`, opts.token);
  const baseTreeSha = commitData.tree.sha;

  const treeEntries: { path: string; mode: '100644'; type: 'blob'; sha: string }[] = [];
  for (let i = 0; i < opts.files.length; i++) {
    const f = opts.files[i];
    opts.onProgress?.(`Uploading ${f.relativePath} (${i + 1}/${opts.files.length})...`);
    const blob = await ghRequest<{ sha: string }>(`${base}/git/blobs`, opts.token, {
      method: 'POST',
      body: JSON.stringify({
        content: uint8ToBase64(f.bytes),
        encoding: 'base64',
      }),
    });
    treeEntries.push({
      path: `setups/${opts.slug}/${f.relativePath}`,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  opts.onProgress?.('Creating repository tree...');
  const tree = await ghRequest<{ sha: string }>(`${base}/git/trees`, opts.token, {
    method: 'POST',
    body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
  });

  opts.onProgress?.('Recording atomic commit...');
  const newCommit = await ghRequest<{ sha: string; html_url: string }>(`${base}/git/commits`, opts.token, {
    method: 'POST',
    body: JSON.stringify({
      message: `Add setup: ${opts.title} (setups/${opts.slug})`,
      tree: tree.sha,
      parents: [headCommitSha],
    }),
  });

  opts.onProgress?.(`Updating ${opts.branch} branch...`);
  await ghRequest(`${base}/git/refs/${refPath}`, opts.token, {
    method: 'PATCH',
    body: JSON.stringify({ sha: newCommit.sha, force: false }),
  });

  return {
    commitSha: newCommit.sha,
    commitUrl: newCommit.html_url || `https://github.com/${opts.owner}/${opts.repo}/commit/${newCommit.sha}`,
    actionsUrl: `https://github.com/${opts.owner}/${opts.repo}/actions`,
    setupFolderUrl: `https://github.com/${opts.owner}/${opts.repo}/tree/${opts.branch}/setups/${opts.slug}`,
  };
}

// Pure CRC32 + Stored ZIP generator for zero-token offline Setup Bundle export
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function buildSetupBundleZip(slug: string, files: SetupUploadFile[]): Blob {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  const prefix = slug ? `${slug}/` : '';
  for (const f of files) {
    const nameBytes = enc.encode(`${prefix}${f.relativePath}`);
    const crc = crc32(f.bytes);
    const size = f.bytes.length;

    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // Store
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);

    locals.push(lh, f.bytes);

    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centrals.push(ch);

    offset += lh.length + size;
  }

  let cdSize = 0;
  for (const c of centrals) cdSize += c.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...locals, ...centrals, eocd] as BlobPart[], { type: 'application/zip' });
}
