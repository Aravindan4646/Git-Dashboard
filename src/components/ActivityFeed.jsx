import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequest,
  Search,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { formatExactTimestamp, formatRelativeTime } from '../utils/formatters.js';

export default function ActivityFeed({ commits, pullRequests, pushes }) {
  const [activeTab, setActiveTab] = useState('commits');
  const [search, setSearch] = useState('');
  const [prFilter, setPrFilter] = useState('all');
  const [copiedSha, setCopiedSha] = useState(null);

  function copySha(sha) {
    navigator.clipboard?.writeText(sha);
    setCopiedSha(sha);
    setTimeout(() => setCopiedSha(null), 1500);
  }

  const filteredCommits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return commits;
    return commits.filter(
      (c) =>
        c.message.toLowerCase().includes(q) ||
        c.author.toLowerCase().includes(q) ||
        c.repoName.toLowerCase().includes(q) ||
        c.sha.toLowerCase().includes(q)
    );
  }, [commits, search]);

  const filteredPrs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pullRequests.filter((pr) => {
      if (prFilter !== 'all' && pr.state !== prFilter) return false;
      if (!q) return true;
      return (
        pr.title.toLowerCase().includes(q) ||
        pr.author.toLowerCase().includes(q) ||
        pr.repoName.toLowerCase().includes(q) ||
        String(pr.number).includes(q)
      );
    });
  }, [pullRequests, prFilter, search]);

  const filteredPushes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pushes;
    return pushes.filter(
      (p) =>
        p.repoName.toLowerCase().includes(q) ||
        p.pusher.toLowerCase().includes(q) ||
        p.branch.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q)
    );
  }, [pushes, search]);

  const tabs = [
    {
      id: 'commits',
      label: 'Commits & Timestamps',
      count: commits.length,
      icon: GitCommitHorizontal,
    },
    {
      id: 'prs',
      label: 'Pull Requests',
      count: pullRequests.length,
      icon: GitPullRequest,
    },
    {
      id: 'pushes',
      label: 'Push History',
      count: pushes.length,
      icon: UploadCloud,
    },
  ];

  return (
    <section className="rounded-2xl border border-slate-800/80 bg-[#0f1623]/90 shadow-lg shadow-black/20">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-slate-800 text-white shadow-sm ring-1 ring-slate-700'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                <span className="rounded-full bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'prs' && (
            <div className="flex rounded-lg border border-slate-800 bg-slate-900/90 p-0.5 text-[11px]">
              {['all', 'open', 'merged', 'closed'].map((state) => (
                <button
                  key={state}
                  type="button"
                  onClick={() => setPrFilter(state)}
                  className={`rounded-md px-2.5 py-1 capitalize transition ${
                    prFilter === state
                      ? 'bg-slate-800 font-semibold text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {state}
                </button>
              ))}
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-52 rounded-lg border border-slate-800 bg-slate-900/90 py-1.5 pr-3 pl-8 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-emerald-500/50"
            />
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="divide-y divide-slate-800/60">
        {activeTab === 'commits' &&
          (filteredCommits.length > 0 ? (
            filteredCommits.map((commit) => (
              <div
                key={`${commit.repoName}-${commit.sha}`}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-800/25 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-sky-300">
                      {commit.repoName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      <GitBranch className="h-3 w-3 text-slate-400" />
                      {commit.branch}
                    </span>
                    <button
                      type="button"
                      onClick={() => copySha(commit.sha)}
                      title="Copy full commit SHA"
                      className="inline-flex items-center gap-1 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-amber-300/90 ring-1 ring-slate-800 transition hover:ring-slate-700"
                    >
                      {commit.sha.slice(0, 7)}
                      {copiedSha === commit.sha ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3 text-slate-500" />
                      )}
                    </button>
                    {commit.url && (
                      <a
                        href={commit.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-500 hover:text-sky-400"
                        title="View commit on GitHub"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>

                  <p className="mt-1.5 truncate text-sm font-medium text-slate-100">
                    {commit.message}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span>
                      by <strong className="font-medium text-slate-300">{commit.author}</strong>
                    </span>
                    {commit.additions !== null && commit.deletions !== null && (
                      <span className="font-mono text-[11px]">
                        <span className="text-emerald-400">+{commit.additions}</span>{' '}
                        <span className="text-rose-400">-{commit.deletions}</span>
                        {commit.filesChanged ? ` · ${commit.filesChanged} files` : ''}
                      </span>
                    )}
                  </div>
                </div>

                {/* Exact & Relative Timestamp */}
                <div className="shrink-0 text-left sm:text-right">
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1 font-mono text-xs text-slate-200 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-emerald-400" />
                    {formatExactTimestamp(commit.timestamp)}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {formatRelativeTime(commit.timestamp)}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <EmptyState label="No commits match your filter." />
          ))}

        {activeTab === 'prs' &&
          (filteredPrs.length > 0 ? (
            filteredPrs.map((pr) => (
              <div
                key={pr.id}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-800/25 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <PrStateBadge state={pr.state} />
                    <span className="font-mono text-xs font-semibold text-slate-400">
                      #{pr.number}
                    </span>
                    <span className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                      {pr.repoName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {pr.branch} → {pr.baseBranch}
                    </span>
                    {pr.url && (
                      <a
                        href={pr.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-500 hover:text-sky-400"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>

                  <p className="mt-1.5 truncate text-sm font-medium text-slate-100">
                    {pr.title}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span>
                      opened by <strong className="text-slate-300">{pr.author}</strong>
                    </span>
                    {pr.commitsCount !== null && (
                      <span className="font-mono text-[11px]">
                        {pr.commitsCount} commits
                      </span>
                    )}
                    {pr.additions !== null && pr.deletions !== null && (
                      <span className="font-mono text-[11px]">
                        <span className="text-emerald-400">+{pr.additions}</span>{' '}
                        <span className="text-rose-400">-{pr.deletions}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0 text-left sm:text-right">
                  <div className="font-mono text-xs text-slate-200 tabular-nums">
                    {formatExactTimestamp(pr.mergedAt || pr.updatedAt)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {pr.mergedAt ? 'Merged ' : 'Updated '}
                    {formatRelativeTime(pr.mergedAt || pr.updatedAt)}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <EmptyState label="No pull requests match your filter." />
          ))}

        {activeTab === 'pushes' &&
          (filteredPushes.length > 0 ? (
            filteredPushes.map((push) => (
              <div
                key={push.id}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-800/25 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                      +{push.commitsInPush} commit{push.commitsInPush === 1 ? '' : 's'} pushed
                    </span>
                    <span className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                      {push.repoName}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      <GitBranch className="h-3 w-3 text-slate-400" />
                      {push.branch}
                    </span>
                    <span className="font-mono text-[11px] text-amber-300/90">
                      {push.headSha}
                    </span>
                  </div>

                  <p className="mt-1.5 truncate text-sm font-medium text-slate-100">
                    {push.summary}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    pushed by <strong className="text-slate-300">{push.pusher}</strong>
                  </p>
                </div>

                <div className="shrink-0 text-left sm:text-right">
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1 font-mono text-xs text-slate-200 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-emerald-400" />
                    {formatExactTimestamp(push.timestamp)}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-400">
                    {formatRelativeTime(push.timestamp)}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <EmptyState label="No push events match your filter." />
          ))}
      </div>
    </section>
  );
}

function PrStateBadge({ state }) {
  if (state === 'open') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
        <GitPullRequest className="h-3 w-3" />
        Open
      </span>
    );
  }
  if (state === 'merged') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/30 bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-300">
        <GitMerge className="h-3 w-3" />
        Merged
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300">
      <XCircle className="h-3 w-3" />
      Closed
    </span>
  );
}

function EmptyState({ label }) {
  return <div className="px-5 py-12 text-center text-sm text-slate-500">{label}</div>;
}
