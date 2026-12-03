import { FolderGit2, GitPullRequest, UploadCloud, GitCommitHorizontal } from 'lucide-react';
import { formatCompactNumber, formatExactTimestamp, formatRelativeTime } from '../utils/formatters.js';

export default function KpiCards({ repos, pullRequests, pushes, commits, selectedRepoName }) {
  const publicCount = repos.filter((r) => r.visibility === 'public').length;
  const privateCount = repos.length - publicCount;

  const prTotals = repos.reduce(
    (acc, r) => {
      acc.open += r.prCounts.open;
      acc.merged += r.prCounts.merged;
      acc.closed += r.prCounts.closed;
      acc.total += r.prCounts.total;
      return acc;
    },
    { open: 0, merged: 0, closed: 0, total: 0 }
  );

  const totalPushes = repos.reduce((sum, r) => sum + (r.pushCount || 0), 0);
  const totalCommits = repos.reduce((sum, r) => sum + (r.commitCount || 0), 0);

  const latestPush = pushes[0]?.timestamp || repos[0]?.lastPushAt || null;
  const latestCommit = commits[0]?.timestamp || repos[0]?.lastCommitAt || null;

  const cards = [
    {
      label: selectedRepoName ? 'Selected Repository' : 'Total Repositories',
      value: selectedRepoName ? '1' : String(repos.length),
      subtext: selectedRepoName
        ? selectedRepoName
        : `${publicCount} public · ${privateCount} private`,
      icon: FolderGit2,
      accent: 'text-sky-400',
      iconBg: 'bg-sky-500/10 border-sky-500/20',
      badge: `${new Set(repos.map((r) => r.language)).size} languages`,
    },
    {
      label: 'Pull Requests (PRs)',
      value: formatCompactNumber(prTotals.total),
      subtext: `${prTotals.open} open · ${prTotals.merged} merged · ${prTotals.closed} closed`,
      icon: GitPullRequest,
      accent: 'text-violet-400',
      iconBg: 'bg-violet-500/10 border-violet-500/20',
      badge: `${pullRequests.length} tracked`,
    },
    {
      label: 'Push Counts',
      value: formatCompactNumber(totalPushes),
      subtext: latestPush
        ? `Last push ${formatRelativeTime(latestPush)}`
        : 'No recent push timestamps',
      titleAttr: latestPush ? formatExactTimestamp(latestPush) : '',
      icon: UploadCloud,
      accent: 'text-emerald-400',
      iconBg: 'bg-emerald-500/10 border-emerald-500/20',
      badge: `${pushes.length} push events`,
    },
    {
      label: 'Commits & Timestamp',
      value: formatCompactNumber(totalCommits),
      subtext: latestCommit
        ? `Latest: ${formatExactTimestamp(latestCommit)}`
        : 'No commits recorded',
      icon: GitCommitHorizontal,
      accent: 'text-amber-400',
      iconBg: 'bg-amber-500/10 border-amber-500/20',
      badge: latestCommit ? formatRelativeTime(latestCommit) : '—',
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            title={card.titleAttr || undefined}
            className="group relative overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0f1623]/90 p-5 shadow-lg shadow-black/20 transition-all hover:border-slate-700"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
                  {card.label}
                </p>
                <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-white tabular-nums">
                  {card.value}
                </p>
              </div>
              <div className={`rounded-xl border p-2.5 ${card.iconBg}`}>
                <Icon className={`h-5 w-5 ${card.accent}`} />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
              <span className="truncate text-xs text-slate-400">{card.subtext}</span>
              <span className="shrink-0 rounded-full bg-slate-800/90 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                {card.badge}
              </span>
            </div>
          </div>
        );
      })}
    </section>
  );
}
