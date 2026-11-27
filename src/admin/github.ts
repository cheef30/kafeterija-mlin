// Minimalni GitHub API klijent za admin panel.
// Sve izmene idu kao jedan commit preko Git Data API-ja (blobovi → stablo → commit → ref).

export const REPO = { owner: 'cheef30', name: 'kafeterija-mlin' };

export function branch(): string {
  try {
    return localStorage.getItem('mlin-admin-branch') || 'main';
  } catch {
    return 'main';
  }
}

export class GitHubError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface FileChange {
  path: string;
  /** tekst (JSON) ili binarni sadržaj (slika); izostaviti za brisanje */
  content?: string | Blob;
  delete?: boolean;
}

const API = 'https://api.github.com';

export class GitHub {
  constructor(private token: string) {}

  private async req<T = any>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(path.startsWith('http') ? path : `${API}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
      },
    });
    if (!res.ok) {
      let msg = res.statusText;
      try { msg = (await res.json()).message || msg; } catch { /* prazan odgovor */ }
      throw new GitHubError(res.status, msg);
    }
    return res.status === 204 ? (undefined as T) : res.json();
  }

  private get repo() { return `/repos/${REPO.owner}/${REPO.name}`; }

  /** Proverava ključ: vraća korisnika i da li sme da piše u repo. */
  async proveri(): Promise<{ login: string; name: string; avatar: string; mozePisati: boolean }> {
    const [user, repo] = await Promise.all([
      this.req('/user').catch(() => null),
      this.req(this.repo),
    ]);
    const mozePisati = !!(repo.permissions?.push || repo.permissions?.admin || repo.permissions?.maintain);
    return { login: user?.login ?? 'korisnik', name: user?.name || user?.login || 'Korisnik', avatar: user?.avatar_url ?? '', mozePisati };
  }

  /** Tekstualni fajl sa grane, sa SHA blob-a (za otkrivanje konflikata). */
  async procitaj(path: string): Promise<{ text: string; sha: string }> {
    const r = await this.req(`${this.repo}/contents/${encodePath(path)}?ref=${encodeURIComponent(branch())}`);
    return { text: decodeBase64Utf8(r.content), sha: r.sha };
  }

  async shaFajla(path: string): Promise<string | null> {
    try {
      const r = await this.req(`${this.repo}/contents/${encodePath(path)}?ref=${encodeURIComponent(branch())}`);
      return r.sha;
    } catch (e) {
      if (e instanceof GitHubError && e.status === 404) return null;
      throw e;
    }
  }

  async poslednjiCommit(): Promise<{ sha: string; poruka: string; datum: string; autor: string }> {
    const c = await this.req(`${this.repo}/commits/${encodeURIComponent(branch())}`);
    return { sha: c.sha, poruka: c.commit.message.split('\n')[0], datum: c.commit.author.date, autor: c.commit.author.name };
  }

  /** Svi fajlovi u jednom commitu. Vraća SHA novog commita. */
  async commit(changes: FileChange[], poruka: string, onProgress?: (korak: string) => void): Promise<string> {
    const ref = await this.req(`${this.repo}/git/ref/heads/${encodeURIComponent(branch())}`);
    const parent = ref.object.sha;
    const parentCommit = await this.req(`${this.repo}/git/commits/${parent}`);

    const tree: any[] = [];
    let i = 0;
    for (const ch of changes) {
      i++;
      if (ch.delete) {
        tree.push({ path: ch.path, mode: '100644', type: 'blob', sha: null });
        continue;
      }
      if (typeof ch.content === 'string') {
        tree.push({ path: ch.path, mode: '100644', type: 'blob', content: ch.content });
        continue;
      }
      onProgress?.(`Šaljem fajl ${i} od ${changes.length}`);
      const blob = await this.req(`${this.repo}/git/blobs`, {
        method: 'POST',
        body: JSON.stringify({ content: await blobToBase64(ch.content!), encoding: 'base64' }),
      });
      tree.push({ path: ch.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    onProgress?.('Pravim izmenu');
    const newTree = await this.req(`${this.repo}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ base_tree: parentCommit.tree.sha, tree }),
    });
    const commit = await this.req(`${this.repo}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({ message: poruka, tree: newTree.sha, parents: [parent] }),
    });
    onProgress?.('Upisujem na granu');
    await this.req(`${this.repo}/git/refs/heads/${encodeURIComponent(branch())}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: commit.sha, force: false }),
    });
    return commit.sha;
  }

  /** Stanje GitHub Actions objave za dati commit. null = još nema pokrenute objave. */
  async objava(sha: string): Promise<{ status: string; zakljucak: string | null; url: string } | null> {
    try {
      const r = await this.req(`${this.repo}/actions/runs?head_sha=${sha}&per_page=5`);
      const run = r.workflow_runs?.[0];
      return run ? { status: run.status, zakljucak: run.conclusion, url: run.html_url } : null;
    } catch {
      return null;
    }
  }
}

const encodePath = (p: string) => p.split('/').map(encodeURIComponent).join('/');

function decodeBase64Utf8(b64: string): string {
  const bin = atob(b64.replace(/\n/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
