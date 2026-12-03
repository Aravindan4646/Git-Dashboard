import { useMemo, useState } from 'react';
import { BarChart3, CalendarDays, GitPullRequest } from 'lucide-react';
import { formatShortDate } from '../utils/formatters.js';

export default function ActivityCharts({ repos }) {
  const [rangeMode, setRangeMode] = useState('auto');
  const [hoveredBar, setHoveredBar] = useState(null);
  const [hoveredCell, setHoveredCell] = useState(null);

  // Aggregate daily push & commit series across filtered repos
  const aggregatedDays = useMemo(() => {
    const map = new Map();
    for (const repo of repos) {
      for (const entry of repo.dailyActivity || []) {
        const existing = map.get(entry.date) || { date: entry.date, pushes: 0, commits: 0 };
        existing.pushes += entry.pushes || 0;
        existing.commits += entry.commits || 0;
        map.set(entry.date, existing);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [repos]);

  const activeDaysOnly = useMemo(
    () => aggregatedDays.filter((d) => d.pushes > 0 || d.commits > 0),
    [aggregatedDays]
  );

  const hasRecent30Activity = useMemo(() => {
    const cutoff = new Date(Date.now() - 30 * 86400 * 1000).toISOString().slice(0, 10);
    return activeDaysOnly.some((d) => d.date >= cutoff);
  }, [activeDaysOnly]);

  const effectiveMode = useMemo(() => {
    if (rangeMode !== 'auto') return rangeMode;
    return hasRecent30Activity ? '14d' : 'active';
  }, [rangeMode, hasRecent30Activity]);

  const chartDays = useMemo(() => {
    if (effectiveMode === 'active') {
      if (activeDaysOnly.length === 0) return aggregatedDays.slice(-14);
      // Show up to the latest 24 active days (or pad around the latest active window)
      const latestActive = activeDaysOnly.slice(-24);
      if (latestActive.length >= 6) return latestActive;
      // Build a 14-day window ending on the latest active date so bars have clean spacing
      const endDate = new Date(`${latestActive[latestActive.length - 1].date}T00:00:00Z`);
      const byDate = new Map(latestActive.map((d) => [d.date, d]));
      const padded = [];
      for (let i = 13; i >= 0; i--) {
        const dt = new Date(endDate.getTime() - i * 86400 * 1000).toISOString().slice(0, 10);
        padded.push(byDate.get(dt) || { date: dt, pushes: 0, commits: 0 });
      }
      return padded;
    }
    const count = effectiveMode === '30d' ? 30 : 14;
    const todayStr = new Date().toISOString().slice(0, 10);
    const cutoff = new Date(Date.now() - (count - 1) * 86400 * 1000).toISOString().slice(0, 10);
    const byDate = new Map(aggregatedDays.map((d) => [d.date, d]));
    const windowDays = [];
    for (let i = count - 1; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400 * 1000).toISOString().slice(0, 10);
      if (dt >= cutoff && dt <= todayStr) {
        windowDays.push(byDate.get(dt) || { date: dt, pushes: 0, commits: 0 });
      }
    }
    return windowDays;
  }, [effectiveMode, activeDaysOnly, aggregatedDays]);

  const maxDailyVal = useMemo(() => {
    let max = 4;
    for (const d of chartDays) {
      max = Math.max(max, d.commits, d.pushes);
    }
    return max;
  }, [chartDays]);

  // PR breakdown
  const prSummary = useMemo(() => {
    return repos.reduce(
      (acc, r) => {
        acc.open += r.prCounts.open;
        acc.merged += r.prCounts.merged;
        acc.closed += r.prCounts.closed;
        acc.total += r.prCounts.total;
        return acc;
      },
      { open: 0, merged: 0, closed: 0, total: 0 }
    );
  }, [repos]);

  // Top repos ranked by pushes + commits
  const topRepos = useMemo(() => {
    return [...repos]
      .sort((a, b) => b.pushCount + b.commitCount - (a.pushCount + a.commitCount))
      .slice(0, 5);
  }, [repos]);

  const maxRepoActivity = useMemo(() => {
    return Math.max(1, ...topRepos.map((r) => Math.max(r.pushCount, r.commitCount)));
  }, [topRepos]);

  // 12-week heatmap (84 days ending on today if recent activity exists, else ending on latest active date)
  const { heatmapWeeks, heatmapDaysFlat, heatmapRangeLabel } = useMemo(() => {
    const byDate = new Map(aggregatedDays.map((d) => [d.date, d]));
    let endMs = Date.now();
    if (!hasRecent30Activity && activeDaysOnly.length > 0) {
      const latestStr = activeDaysOnly[activeDaysOnly.length - 1].date;
      endMs = new Date(`${latestStr}T00:00:00Z`).getTime();
    }
    const flat = [];
    for (let i = 83; i >= 0; i--) {
      const dt = new Date(endMs - i * 86400 * 1000).toISOString().slice(0, 10);
      flat.push(byDate.get(dt) || { date: dt, pushes: 0, commits: 0 });
    }
    const weeks = [];
    for (let i = 0; i < flat.length; i += 7) {
      weeks.push(flat.slice(i, i + 7));
    }
    const label = `${formatShortDate(flat[0].date)} – ${formatShortDate(flat[flat.length - 1].date)}`;
    return { heatmapWeeks: weeks, heatmapDaysFlat: flat, heatmapRangeLabel: label };
  }, [aggregatedDays, hasRecent30Activity, activeDaysOnly]);

  const maxHeat = useMemo(() => {
    let max = 1;
    for (const d of heatmapDaysFlat) {
      max = Math.max(max, d.commits + d.pushes);
    }
    return max;
  }, [heatmapDaysFlat]);

  function getHeatClass(total) {
    if (total === 0) return 'bg-slate-800/70 border-slate-800';
    const ratio = total / maxHeat;
    if (ratio < 0.25) return 'bg-emerald-950/90 border-emerald-800/50';
    if (ratio < 0.5) return 'bg-emerald-800/80 border-emerald-600/40';
    if (ratio < 0.75) return 'bg-emerald-600/85 border-emerald-400/50';
    return 'bg-emerald-400 border-emerald-200/70';
  }

  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Push & Commit Velocity Chart */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#0f1623]/90 p-5 shadow-lg shadow-black/20 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2">
              <BarChart3 className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Push & Commit Velocity</h2>
              <p className="text-xs text-slate-400">
                {effectiveMode === 'active'
                  ? `Showing ${chartDays.length} days around latest repository activity`
                  : `Daily push events vs. commits over the last ${effectiveMode}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                Pushes
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
                Commits
              </span>
            </div>

            <div className="flex rounded-lg border border-slate-800 bg-slate-900/80 p-0.5 text-xs">
              {[
                { id: '14d', label: '14d' },
                { id: '30d', label: '30d' },
                { id: 'active', label: 'Active' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRangeMode(opt.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    effectiveMode === opt.id
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chart Area */}
        <div className="relative mt-6 h-56 select-none">
          {hoveredBar && (
            <div className="pointer-events-none absolute top-0 right-0 z-10 rounded-xl border border-slate-700 bg-slate-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
              <div className="font-mono font-semibold text-slate-200">{hoveredBar.date}</div>
              <div className="mt-1 flex items-center gap-3">
                <span className="text-emerald-400">
                  Pushes: <strong className="font-mono">{hoveredBar.pushes}</strong>
                </span>
                <span className="text-sky-400">
                  Commits: <strong className="font-mono">{hoveredBar.commits}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Horizontal Gridlines */}
          <div className="pointer-events-none absolute inset-x-0 top-2 bottom-7 flex flex-col justify-between">
            {[1, 0.5, 0].map((step) => (
              <div key={step} className="flex items-center gap-2">
                <span className="w-7 text-right font-mono text-[10px] text-slate-500 tabular-nums">
                  {Math.round(maxDailyVal * step)}
                </span>
                <div className="h-px flex-1 border-b border-dashed border-slate-800/80" />
              </div>
            ))}
          </div>

          {/* Bars */}
          <div className="absolute inset-x-0 top-2 right-1 bottom-0 left-9 flex items-end gap-1">
            {chartDays.map((day, idx) => {
              const pushPct = (day.pushes / maxDailyVal) * 100;
              const commitPct = (day.commits / maxDailyVal) * 100;
              const showLabel =
                chartDays.length <= 16 ? idx % 2 === 0 || idx === chartDays.length - 1 : idx % 5 === 0;

              return (
                <div
                  key={day.date}
                  onMouseEnter={() => setHoveredBar(day)}
                  onMouseLeave={() => setHoveredBar(null)}
                  className="group flex h-full flex-1 flex-col items-center justify-end"
                >
                  <div className="flex h-[calc(100%-24px)] w-full items-end justify-center gap-[2px] px-[1px]">
                    <div
                      style={{ height: `${Math.max(day.pushes > 0 ? 4 : 0, pushPct)}%` }}
                      className="w-1/2 max-w-[12px] rounded-t-sm bg-emerald-400/85 transition-all group-hover:bg-emerald-300"
                    />
                    <div
                      style={{ height: `${Math.max(day.commits > 0 ? 4 : 0, commitPct)}%` }}
                      className="w-1/2 max-w-[12px] rounded-t-sm bg-sky-400/80 transition-all group-hover:bg-sky-300"
                    />
                  </div>
                  <span className="mt-1.5 h-4 font-mono text-[10px] text-slate-500">
                    {showLabel ? formatShortDate(day.date) : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* PR Distribution + 12-Week Heatmap */}
      <div className="flex flex-col gap-5 lg:col-span-5">
        {/* PR Breakdown & Top Repo Pushes */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#0f1623]/90 p-5 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg border border-violet-500/20 bg-violet-500/10 p-2">
                <GitPullRequest className="h-4 w-4 text-violet-400" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">PR Distribution & Repo Pushes</h2>
                <p className="text-xs text-slate-400">
                  {prSummary.total} total pull requests across {repos.length} repo
                  {repos.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
          </div>

          {/* Segmented PR Bar */}
          <div className="mt-4">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              {prSummary.total > 0 ? (
                <>
                  <div
                    style={{ width: `${(prSummary.merged / prSummary.total) * 100}%` }}
                    className="bg-violet-500 transition-all"
                    title={`Merged: ${prSummary.merged}`}
                  />
                  <div
                    style={{ width: `${(prSummary.open / prSummary.total) * 100}%` }}
                    className="bg-emerald-400 transition-all"
                    title={`Open: ${prSummary.open}`}
                  />
                  <div
                    style={{ width: `${(prSummary.closed / prSummary.total) * 100}%` }}
                    className="bg-rose-500/80 transition-all"
                    title={`Closed: ${prSummary.closed}`}
                  />
                </>
              ) : null}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-violet-500" />
                Merged <strong className="font-mono text-white">{prSummary.merged}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Open <strong className="font-mono text-white">{prSummary.open}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Closed <strong className="font-mono text-white">{prSummary.closed}</strong>
              </span>
            </div>
          </div>

          {/* Top Repos Push vs Commit comparison */}
          <div className="mt-4 space-y-2.5 border-t border-slate-800/80 pt-3.5">
            {topRepos.map((repo) => (
              <div key={repo.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-mono text-slate-300">{repo.name}</span>
                  <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                    <span className="text-emerald-400">{repo.pushCount} pushes</span> ·{' '}
                    <span className="text-sky-400">{repo.commitCount} commits</span>
                  </span>
                </div>
                <div className="flex h-1.5 w-full gap-1 overflow-hidden rounded-full bg-slate-800/90">
                  <div
                    style={{ width: `${(repo.pushCount / maxRepoActivity) * 50}%` }}
                    className="rounded-full bg-emerald-400"
                  />
                  <div
                    style={{ width: `${(repo.commitCount / maxRepoActivity) * 50}%` }}
                    className="rounded-full bg-sky-400"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 12-Week Push & Commit Heatmap */}
        <div className="rounded-2xl border border-slate-800/80 bg-[#0f1623]/90 p-5 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-emerald-400" />
              <h3 className="text-xs font-semibold tracking-wider text-slate-200 uppercase">
                12-Week Push & Commit Heatmap
              </h3>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              {hoveredCell
                ? `${hoveredCell.date}: ${hoveredCell.pushes}p / ${hoveredCell.commits}c`
                : heatmapRangeLabel}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-12 gap-1.5">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1.5">
                {week.map((cell) => {
                  const total = cell.pushes + cell.commits;
                  return (
                    <div
                      key={cell.date}
                      onMouseEnter={() => setHoveredCell(cell)}
                      onMouseLeave={() => setHoveredCell(null)}
                      title={`${cell.date} — ${cell.pushes} pushes, ${cell.commits} commits`}
                      className={`aspect-square w-full rounded-[3px] border transition-transform hover:scale-125 ${getHeatClass(
                        total
                      )}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
