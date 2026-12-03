import { useMemo, useState } from 'react';
import { ArrowUpDown, ExternalLink, GitBranch, Lock, Globe, Star, Search } from 'lucide-react';
import { formatExactTimestamp, formatRelativeTime } from '../utils/formatters.js';

export default function RepoTable({ repos, selectedRepoName, onSelectRepo }) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('lastCommitAt');
  const [sortDir, setSortDir] = useState('desc');

  function toggleSort(field) {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? repos.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.language.toLowerCase().includes(q) ||
            (r.description || '').toLowerCase().includes(q)
        )
      : repos;

    return [...list].sort((a, b) => {
      let valA;
      let valB;
      if (sortBy === 'name') {
        valA = a.name.toLowerCase();
        valB = b.name.toLowerCase();
      } else if (sortBy === 'prs') {
        valA = a.prCounts.total;
        valB = b.prCounts.total;
      } else if (sortBy === 'pushes') {
        valA = a.pushCount;
        valB = b.pushCount;
      } else if (sortBy === 'commits') {
        valA = a.commitCount;
        valB = b.commitCount;
      } else {
        valA = new Date(a.lastCommitAt || 0).getTime();
        valB = new Date(b.lastCommitAt || 0).getTime();
      }

      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [repos, query, sortBy, sortDir]);

  const maxPushes = Math.max(1, ...repos.map((r) => r.pushCount || 0));

  return (
    <section className="rounded-2xl border border-slate-800/80 bg-[#0f1623]/90 shadow-lg shadow-black/20">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            Repositories ({repos.length})
          </h2>
          <p className="text-xs text-slate-400">
            Click any repository row to filter PRs, push counts, and commit timestamps
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedRepoName && (
            <button
              type="button"
              onClick={() => onSelectRepo(null)}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
            >
              Clear filter: {selectedRepoName}
            </button>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter repositories..."
              className="w-52 rounded-lg border border-slate-800 bg-slate-900/90 py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-emerald-500/50"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-slate-800/80 bg-slate-900/40 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            <tr>
              <th className="px-5 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('name')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Repository <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('prs')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Pull Requests <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('pushes')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Push Count <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('commits')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Commits <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-5 py-3">
                <button
                  type="button"
                  onClick={() => toggleSort('lastCommitAt')}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  Last Commit / Push Timestamp <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filtered.map((repo) => {
              const isSelected = selectedRepoName === repo.name;
              return (
                <tr
                  key={repo.id}
                  onClick={() => onSelectRepo(isSelected ? null : repo.name)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-emerald-500/10 hover:bg-emerald-500/15'
                      : 'hover:bg-slate-800/35'
                  }`}
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-start gap-2.5">
                      <span
                        className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: repo.languageColor }}
                        title={repo.language}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-white">
                            {repo.name}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-300">
                            {repo.visibility === 'private' ? (
                              <Lock className="h-2.5 w-2.5 text-amber-400" />
                            ) : (
                              <Globe className="h-2.5 w-2.5 text-sky-400" />
                            )}
                            {repo.visibility}
                          </span>
                          {repo.url && (
                            <a
                              href={repo.url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-slate-500 transition hover:text-sky-400"
                              title="Open on GitHub"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                        <p className="mt-0.5 max-w-xs truncate text-xs text-slate-400">
                          {repo.description}
                        </p>
                        <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500">
                          <span>{repo.language}</span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <GitBranch className="h-3 w-3" />
                            {repo.defaultBranch}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Star className="h-3 w-3 text-amber-400/80" />
                            {repo.stars}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-mono text-sm font-semibold text-white tabular-nums">
                      {repo.prCounts.total} PRs
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-emerald-300">
                        {repo.prCounts.open} open
                      </span>
                      <span className="rounded bg-violet-500/15 px-1.5 py-0.5 font-mono text-violet-300">
                        {repo.prCounts.merged} merged
                      </span>
                      {repo.prCounts.closed > 0 && (
                        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-rose-300">
                          {repo.prCounts.closed} closed
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                        {repo.pushCount}
                      </span>
                      <span className="text-slate-500">pushes</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-slate-800">
                      <div
                        style={{ width: `${Math.round((repo.pushCount / maxPushes) * 100)}%` }}
                        className="h-full rounded-full bg-emerald-400"
                      />
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <span className="font-mono text-sm font-semibold text-sky-300 tabular-nums">
                      {repo.commitCount}
                    </span>
                    <div className="mt-0.5 text-[11px] text-slate-500">commits</div>
                  </td>

                  <td className="px-5 py-3.5">
                    <div className="font-mono text-xs font-medium text-slate-200 tabular-nums">
                      {formatExactTimestamp(repo.lastCommitAt || repo.lastPushAt)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {formatRelativeTime(repo.lastCommitAt || repo.lastPushAt)}
                      {repo.lastPushAt && repo.lastPushAt !== repo.lastCommitAt
                        ? ` · push ${formatRelativeTime(repo.lastPushAt)}`
                        : ''}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                  No repositories match "{query}".
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
