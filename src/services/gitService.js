import { getLanguageColor } from '../utils/formatters.js';

function buildEmptyDaysMap(days = 84) {
  const map = new Map();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400 * 1000).toISOString().slice(0, 10);
    map.set(d, { date: d, pushes: 0, commits: 0 });
  }
  return map;
}

async function githubFetch(url, token) {
  const headers = {
    Accept: 'application/vnd.github+json',
  };
  if (token && token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    if (res.status === 403 && remaining === '0') {
      throw new Error('GitHub API rate limit exceeded. Add a Personal Access Token (PAT) for 5,000 req/hr.');
    }
    if (res.status === 404) {
      throw new Error(`Not found on GitHub (${url}). Check the username or organization name.`);
    }
    if (res.status === 401) {
      throw new Error('Invalid GitHub token. Please verify your Personal Access Token.');
    }
    throw new Error(`GitHub API error (${res.status}): ${res.statusText}`);
  }
  return {
    data: await res.json(),
    rateRemaining: res.headers.get('x-ratelimit-remaining'),
    linkHeader: res.headers.get('link') || '',
  };
}

function parseLastPageCount(linkHeader) {
  if (!linkHeader) return null;
  const match = linkHeader.match(/[?&]page=(\d+)>;\s*rel="last"/);
  return match ? Number(match[1]) : null;
}

/**
 * Fetches live repositories, PR counts, push events, and commit timestamps
 * for a GitHub username or organization via GitHub REST API v3.
 */
export async function fetchGitHubWorkspace({ owner, token = '', maxRepos = 12 }) {
  const cleanOwner = owner.trim();
  const cleanToken = (token || '').trim();
  if (!cleanOwner && !cleanToken) {
    throw new Error('Please enter a GitHub username or organization.');
  }

  let effectiveOwner = cleanOwner;
  let reposResponse;

  // If a PAT is provided, check who owns the token so we can fetch ALL private + public repos via /user/repos
  if (cleanToken) {
    try {
      const authUserRes = await githubFetch('https://api.github.com/user', cleanToken);
      const authLogin = authUserRes.data?.login || '';
      if (!effectiveOwner) {
        effectiveOwner = authLogin;
      }
      if (authLogin && authLogin.toLowerCase() === effectiveOwner.toLowerCase()) {
        reposResponse = await githubFetch(
          `https://api.github.com/user/repos?visibility=all&affiliation=owner,collaborator,organization_member&sort=pushed&direction=desc&per_page=${maxRepos}`,
          cleanToken
        );
      }
    } catch (err) {
      if (err.message.includes('Invalid GitHub token')) {
        throw err;
      }
    }
  }

  if (!reposResponse) {
    try {
      reposResponse = await githubFetch(
        `https://api.github.com/users/${encodeURIComponent(effectiveOwner)}/repos?sort=pushed&direction=desc&per_page=${maxRepos}`,
        cleanToken
      );
    } catch (err) {
      reposResponse = await githubFetch(
        `https://api.github.com/orgs/${encodeURIComponent(effectiveOwner)}/repos?sort=pushed&direction=desc&per_page=${maxRepos}`,
        cleanToken
      );
    }
  }

  const rawRepos = (reposResponse.data || []).slice(0, maxRepos);
  if (rawRepos.length === 0) {
    throw new Error(
      cleanToken
        ? `No repositories found for "${effectiveOwner}".`
        : `No public repositories found for "${effectiveOwner}". If your repos are private, add a GitHub Personal Access Token.`
    );
  }

  let latestRateRemaining = reposResponse.rateRemaining;
  const repos = [];
  const allPullRequests = [];
  const allPushes = [];
  const allCommits = [];

  await Promise.all(
    rawRepos.map(async (raw) => {
      const fullName = raw.full_name;
      const daysMap = buildEmptyDaysMap(84);
      const ensureDay = (dayKey) => {
        if (!daysMap.has(dayKey)) {
          daysMap.set(dayKey, { date: dayKey, pushes: 0, commits: 0 });
        }
        return daysMap.get(dayKey);
      };

      const [pullsRes, commitsRes, eventsRes] = await Promise.allSettled([
        githubFetch(`https://api.github.com/repos/${fullName}/pulls?state=all&per_page=100`, cleanToken),
        githubFetch(`https://api.github.com/repos/${fullName}/commits?per_page=100`, cleanToken),
        githubFetch(`https://api.github.com/repos/${fullName}/events?per_page=100`, cleanToken),
      ]);

      // 1. Pull Requests
      let openPrs = 0;
      let mergedPrs = 0;
      let closedPrs = 0;

      if (pullsRes.status === 'fulfilled') {
        latestRateRemaining = pullsRes.value.rateRemaining ?? latestRateRemaining;
        for (const pr of pullsRes.value.data || []) {
          const isMerged = Boolean(pr.merged_at);
          const state = isMerged ? 'merged' : pr.state === 'open' ? 'open' : 'closed';
          if (state === 'open') openPrs += 1;
          else if (state === 'merged') mergedPrs += 1;
          else closedPrs += 1;

          allPullRequests.push({
            id: `gh-pr-${pr.id}`,
            number: pr.number,
            repoName: raw.name,
            title: pr.title,
            author: pr.user?.login || 'unknown',
            state,
            branch: pr.head?.ref || 'feature',
            baseBranch: pr.base?.ref || raw.default_branch || 'main',
            commitsCount: pr.commits ?? null,
            additions: pr.additions ?? null,
            deletions: pr.deletions ?? null,
            createdAt: pr.created_at,
            updatedAt: pr.updated_at,
            mergedAt: pr.merged_at,
            url: pr.html_url,
          });
        }
      }

      // 2. Commits & Exact Timestamps
      let latestCommitAt = raw.pushed_at;
      let commitCount = 0;
      const repoCommits = [];

      if (commitsRes.status === 'fulfilled') {
        latestRateRemaining = commitsRes.value.rateRemaining ?? latestRateRemaining;
        const commitList = commitsRes.value.data || [];
        commitCount = commitList.length;

        // If 100 commits returned, fetch per_page=1 to get exact total count via Link rel="last"
        if (commitList.length === 100) {
          try {
            const countRes = await githubFetch(
              `https://api.github.com/repos/${fullName}/commits?per_page=1`,
              cleanToken
            );
            const totalFromHeader = parseLastPageCount(countRes.linkHeader);
            if (totalFromHeader) commitCount = totalFromHeader;
          } catch {
            // Keep 100+ fallback
          }
        }

        if (commitList[0]?.commit?.author?.date || commitList[0]?.commit?.committer?.date) {
          latestCommitAt = commitList[0].commit?.author?.date || commitList[0].commit?.committer?.date;
        }

        for (const c of commitList) {
          const ts = c.commit?.author?.date || c.commit?.committer?.date;
          if (ts) {
            ensureDay(ts.slice(0, 10)).commits += 1;
          }
          const commitObj = {
            sha: c.sha,
            repoName: raw.name,
            branch: raw.default_branch || 'main',
            message: (c.commit?.message || '').split('\n')[0],
            author: c.commit?.author?.name || c.author?.login || 'Unknown',
            authorEmail: c.commit?.author?.email || '',
            timestamp: ts,
            additions: null,
            deletions: null,
            filesChanged: null,
            url: c.html_url,
          };
          repoCommits.push(commitObj);
          allCommits.push(commitObj);
        }
      }

      // 3. Push Events (GitHub /events retains ~90 days; for older repos, group commits by day/author)
      let pushCount = 0;
      let latestPushAt = raw.pushed_at;
      let hasLivePushEvents = false;

      if (eventsRes.status === 'fulfilled') {
        latestRateRemaining = eventsRes.value.rateRemaining ?? latestRateRemaining;
        const pushEvents = (eventsRes.value.data || []).filter((ev) => ev.type === 'PushEvent');
        if (pushEvents.length > 0) {
          hasLivePushEvents = true;
          pushCount = pushEvents.length;
          if (pushEvents[0]?.created_at) {
            latestPushAt = pushEvents[0].created_at;
          }
          for (const ev of pushEvents) {
            const ts = ev.created_at;
            const commitsInPush = ev.payload?.size || ev.payload?.commits?.length || 1;
            if (ts) {
              ensureDay(ts.slice(0, 10)).pushes += 1;
            }
            const ref = (ev.payload?.ref || '').replace('refs/heads/', '') || raw.default_branch;
            const firstMsg = ev.payload?.commits?.[0]?.message?.split('\n')[0];
            allPushes.push({
              id: `gh-push-${ev.id}`,
              repoName: raw.name,
              branch: ref,
              pusher: ev.actor?.login || effectiveOwner,
              commitsInPush,
              timestamp: ts,
              headSha: (ev.payload?.head || '').slice(0, 7) || 'HEAD',
              summary: firstMsg || `Pushed ${commitsInPush} commit${commitsInPush === 1 ? '' : 's'} to ${ref}`,
            });
          }
        }
      }

      // If GitHub /events returned 0 pushes (e.g. repo last pushed >90 days ago), derive push sessions from commit batches
      if (!hasLivePushEvents && repoCommits.length > 0) {
        const grouped = new Map();
        for (const c of repoCommits) {
          const day = (c.timestamp || '').slice(0, 10) || 'unknown';
          const key = `${day}::${c.author}`;
          if (!grouped.has(key)) {
            grouped.set(key, {
              day,
              author: c.author,
              timestamp: c.timestamp,
              headSha: c.sha.slice(0, 7),
              summary: c.message,
              commitsInPush: 0,
            });
          }
          grouped.get(key).commitsInPush += 1;
        }
        const derivedPushes = Array.from(grouped.values());
        pushCount = derivedPushes.length;
        latestPushAt = derivedPushes[0]?.timestamp || latestPushAt;
        for (const dp of derivedPushes) {
          if (dp.day !== 'unknown') {
            ensureDay(dp.day).pushes += 1;
          }
          allPushes.push({
            id: `gh-derived-push-${raw.id}-${dp.headSha}`,
            repoName: raw.name,
            branch: raw.default_branch || 'main',
            pusher: dp.author,
            commitsInPush: dp.commitsInPush,
            timestamp: dp.timestamp,
            headSha: dp.headSha,
            summary: dp.summary,
          });
        }
      }

      repos.push({
        id: `gh-${raw.id}`,
        name: raw.name,
        fullName: raw.full_name,
        description: raw.description || 'No description provided.',
        language: raw.language || 'Other',
        languageColor: getLanguageColor(raw.language),
        visibility: raw.private ? 'private' : 'public',
        defaultBranch: raw.default_branch || 'main',
        stars: raw.stargazers_count || 0,
        forks: raw.forks_count || 0,
        prCounts: {
          open: openPrs,
          merged: mergedPrs,
          closed: closedPrs,
          total: openPrs + mergedPrs + closedPrs,
        },
        pushCount,
        commitCount,
        lastPushAt: latestPushAt,
        lastCommitAt: latestCommitAt,
        dailyActivity: Array.from(daysMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
        url: raw.html_url,
      });
    })
  );

  allPullRequests.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  allPushes.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  allCommits.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return {
    sourceType: 'github',
    sourceLabel: `github.com/${effectiveOwner}`,
    hasToken: Boolean(cleanToken),
    rateRemaining: latestRateRemaining,
    fetchedAt: new Date().toISOString(),
    repos,
    pullRequests: allPullRequests,
    pushes: allPushes,
    commits: allCommits,
  };
}

/**
 * Parses pasted `git log --pretty=format:"%H|%an|%ae|%aI|%s"` lines into a repo entry.
 */
export function parseGitLogToRepo({
  repoName,
  branch = 'main',
  language = 'TypeScript',
  openPrs = 0,
  mergedPrs = 0,
  closedPrs = 0,
  pushCount = 0,
  logText,
}) {
  const cleanName = repoName.trim() || 'custom-local-repo';
  const lines = logText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error('Please paste at least one git log line.');
  }

  const daysMap = buildEmptyDaysMap(84);
  const parsedCommits = [];

  for (const line of lines) {
    // Supports "%H|%an|%ae|%aI|%s" OR simple "sha|author|timestamp|message"
    const parts = line.split('|');
    if (parts.length >= 5) {
      const [sha, author, authorEmail, timestampRaw, ...msgParts] = parts;
      const date = new Date(timestampRaw.trim());
      const timestamp = Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
      const dayKey = timestamp.slice(0, 10);
      if (daysMap.has(dayKey)) {
        daysMap.get(dayKey).commits += 1;
        daysMap.get(dayKey).pushes += 1;
      }
      parsedCommits.push({
        sha: sha.trim(),
        repoName: cleanName,
        branch,
        message: msgParts.join('|').trim() || 'Commit message',
        author: author.trim() || 'Developer',
        authorEmail: authorEmail.trim(),
        timestamp,
        additions: null,
        deletions: null,
        filesChanged: null,
        url: null,
      });
    } else if (parts.length >= 3) {
      const [sha, author, timestampRaw, ...msgParts] = parts;
      const date = new Date(timestampRaw.trim());
      const timestamp = Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
      const dayKey = timestamp.slice(0, 10);
      if (daysMap.has(dayKey)) {
        daysMap.get(dayKey).commits += 1;
        daysMap.get(dayKey).pushes += 1;
      }
      parsedCommits.push({
        sha: sha.trim(),
        repoName: cleanName,
        branch,
        message: msgParts.join('|').trim() || 'Commit message',
        author: author.trim() || 'Developer',
        authorEmail: '',
        timestamp,
        additions: null,
        deletions: null,
        filesChanged: null,
        url: null,
      });
    }
  }

  if (parsedCommits.length === 0) {
    throw new Error(
      'Could not parse git log lines. Expected format: %H|%an|%ae|%aI|%s (pipe-separated).'
    );
  }

  parsedCommits.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const latestTs = parsedCommits[0].timestamp;
  const effectivePushCount = Number(pushCount) > 0 ? Number(pushCount) : Math.max(1, Math.ceil(parsedCommits.length / 2));

  const repo = {
    id: `local-${Date.now()}`,
    name: cleanName,
    fullName: `local/${cleanName}`,
    description: 'Imported from local git log telemetry.',
    language,
    languageColor: getLanguageColor(language),
    visibility: 'private',
    defaultBranch: branch,
    stars: 0,
    forks: 0,
    prCounts: {
      open: Number(openPrs) || 0,
      merged: Number(mergedPrs) || 0,
      closed: Number(closedPrs) || 0,
      total: (Number(openPrs) || 0) + (Number(mergedPrs) || 0) + (Number(closedPrs) || 0),
    },
    pushCount: effectivePushCount,
    commitCount: parsedCommits.length,
    lastPushAt: latestTs,
    lastCommitAt: latestTs,
    dailyActivity: Array.from(daysMap.values()),
    url: null,
  };

  const pushes = parsedCommits.slice(0, 8).map((c, idx) => ({
    id: `local-push-${Date.now()}-${idx}`,
    repoName: cleanName,
    branch,
    pusher: c.author,
    commitsInPush: 1,
    timestamp: c.timestamp,
    headSha: c.sha.slice(0, 7),
    summary: c.message,
  }));

  return { repo, commits: parsedCommits, pushes };
}
