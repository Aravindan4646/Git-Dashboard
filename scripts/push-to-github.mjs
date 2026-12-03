import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const ROOT_DIR = process.cwd();
const IGNORE_DIRS = new Set(['node_modules', 'dist', 'dist-ssr', '.git']);
const IGNORE_FILES = new Set(['.DS_Store']);

function shouldIgnoreFile(relPath) {
  const base = path.basename(relPath);
  if (IGNORE_FILES.has(base)) return true;
  if (base === '.env' || base.startsWith('.env.')) return true;
  if (base.endsWith('.log')) return true;
  return false;
}

function collectFiles(dir, prefix = '') {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      results.push(...collectFiles(fullPath, relPath));
    } else if (entry.isFile()) {
      if (!shouldIgnoreFile(relPath)) {
        results.push({ relPath, fullPath });
      }
    }
  }
  return results;
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function ghRequest(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = data?.message || res.statusText;
    throw new Error(`GitHub API ${res.status} on ${url}: ${msg}`);
  }
  return data;
}

async function main() {
  const token =
    process.env.GITHUB_TOKEN ||
    (await ask('Enter your GitHub Personal Access Token (with repo scope): '));

  if (!token) {
    throw new Error('A GitHub Personal Access Token is required.');
  }

  const repoInput =
    process.argv[2] ||
    (await ask('Repository name [git-dashbaord]: ')) ||
    'git-dashbaord';
  const repoName = repoInput.replace(/\s+/g, '-');

  const visibilityAnswer = (await ask('Make repository private? (y/N): ')).toLowerCase();
  const isPrivate = visibilityAnswer === 'y' || visibilityAnswer === 'yes';

  const user = await ghRequest('https://api.github.com/user', token);
  const owner = user.login;
  console.log(`Authenticated as ${owner}`);

  let repo;
  try {
    repo = await ghRequest(`https://api.github.com/repos/${owner}/${repoName}`, token);
    console.log(`Using existing repository ${repo.full_name}`);
  } catch {
    repo = await ghRequest('https://api.github.com/user/repos', token, {
      method: 'POST',
      body: JSON.stringify({
        name: repoName,
        private: isPrivate,
        description: 'GitPulse — Git Repository, PR, Push & Commit Telemetry Dashboard',
        auto_init: true,
      }),
    });
    console.log(`Created repository ${repo.full_name}`);
  }

  const branch = repo.default_branch || 'main';
  const ref = await ghRequest(
    `https://api.github.com/repos/${owner}/${repoName}/git/ref/heads/${branch}`,
    token
  );
  const baseCommitSha = ref.object.sha;

  const files = collectFiles(ROOT_DIR);
  console.log(`Uploading ${files.length} files to ${repo.full_name} (${branch})...`);

  const treeEntries = [];
  for (const file of files) {
    const contentBase64 = fs.readFileSync(file.fullPath).toString('base64');
    const blob = await ghRequest(
      `https://api.github.com/repos/${owner}/${repoName}/git/blobs`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({ content: contentBase64, encoding: 'base64' }),
      }
    );
    treeEntries.push({
      path: file.relPath,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  const tree = await ghRequest(
    `https://api.github.com/repos/${owner}/${repoName}/git/trees`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ tree: treeEntries }),
    }
  );

  const commit = await ghRequest(
    `https://api.github.com/repos/${owner}/${repoName}/git/commits`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        message: 'Initial commit: GitPulse repository dashboard',
        tree: tree.sha,
        parents: [baseCommitSha],
      }),
    }
  );

  await ghRequest(
    `https://api.github.com/repos/${owner}/${repoName}/git/refs/heads/${branch}`,
    token,
    {
      method: 'PATCH',
      body: JSON.stringify({ sha: commit.sha }),
    }
  );

  console.log(`Successfully pushed to ${repo.html_url}`);
}

main().catch((err) => {
  console.error('Push failed:', err.message);
  process.exit(1);
});
