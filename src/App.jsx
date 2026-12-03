import { useEffect, useMemo, useState } from 'react';
import { GitBranch, Github, Loader2, Plus, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';
import { createDemoWorkspace } from './data/mockRepos.js';
import { fetchGitHubWorkspace } from './services/gitService.js';
import KpiCards from './components/KpiCards.jsx';
import ActivityCharts from './components/ActivityCharts.jsx';
import RepoTable from './components/RepoTable.jsx';
import ActivityFeed from './components/ActivityFeed.jsx';
import ConnectModal from './components/ConnectModal.jsx';
import { formatExactTimestamp } from './utils/formatters.js';

const STORAGE_KEY = 'gitpulse_github_link';

function getSavedLink() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore storage parse errors
  }
  const envOwner = import.meta.env.VITE_GITHUB_OWNER;
  if (envOwner) {
    return { owner: envOwner, maxRepos: 8 };
  }
  return null;
}

export default function App() {
  const [workspace, setWorkspace] = useState(() => createDemoWorkspace());
  const [linkedConfig, setLinkedConfig] = useState(() => getSavedLink());
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [selectedRepoName, setSelectedRepoName] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!linkedConfig?.owner) return undefined;

    async function autoSync() {
      setIsSyncing(true);
      setSyncError('');
      try {
        const next = await fetchGitHubWorkspace({
          owner: linkedConfig.owner,
          token: linkedConfig.token || import.meta.env.VITE_GITHUB_TOKEN || '',
          maxRepos: linkedConfig.maxRepos || 8,
        });
        if (!cancelled) {
          setWorkspace(next);
          setSelectedRepoName(null);
        }
      } catch (err) {
        if (!cancelled) {
          setSyncError(err.message || 'Failed to sync linked GitHub account.');
        }
      } finally {
        if (!cancelled) setIsSyncing(false);
      }
    }

    autoSync();
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleRepos = useMemo(() => {
    if (!selectedRepoName) return workspace.repos;
    return workspace.repos.filter((r) => r.name === selectedRepoName);
  }, [workspace.repos, selectedRepoName]);

  const visiblePullRequests = useMemo(() => {
    if (!selectedRepoName) return workspace.pullRequests;
    return workspace.pullRequests.filter((pr) => pr.repoName === selectedRepoName);
  }, [workspace.pullRequests, selectedRepoName]);

  const visiblePushes = useMemo(() => {
    if (!selectedRepoName) return workspace.pushes;
    return workspace.pushes.filter((p) => p.repoName === selectedRepoName);
  }, [workspace.pushes, selectedRepoName]);

  const visibleCommits = useMemo(() => {
    if (!selectedRepoName) return workspace.commits;
    return workspace.commits.filter((c) => c.repoName === selectedRepoName);
  }, [workspace.commits, selectedRepoName]);

  function handleLoadWorkspace(nextWorkspace, config) {
    setWorkspace(nextWorkspace);
    setSelectedRepoName(null);
    setSyncError('');
    if (config?.owner) {
      const toSave = {
        owner: config.owner,
        maxRepos: config.maxRepos || 8,
        token: config.rememberToken ? config.token : '',
      };
      setLinkedConfig({ ...toSave, token: config.token || '' });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
      } catch {
        // Ignore storage errors
      }
    }
  }

  async function handleRefresh() {
    if (workspace.sourceType === 'github' && linkedConfig?.owner) {
      setIsSyncing(true);
      setSyncError('');
      try {
        const next = await fetchGitHubWorkspace({
          owner: linkedConfig.owner,
          token: linkedConfig.token || import.meta.env.VITE_GITHUB_TOKEN || '',
          maxRepos: linkedConfig.maxRepos || 8,
        });
        setWorkspace(next);
      } catch (err) {
        setSyncError(err.message || 'Failed to refresh GitHub data.');
      } finally {
        setIsSyncing(false);
      }
    } else {
      setWorkspace(createDemoWorkspace());
    }
  }

  function handleAppendLocalRepo({ repo, commits, pushes }) {
    setWorkspace((prev) => ({
      ...prev,
      fetchedAt: new Date().toISOString(),
      repos: [repo, ...prev.repos],
      commits: [...commits, ...prev.commits].sort(
        (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
      ),
      pushes: [...pushes, ...prev.pushes].sort(
        (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
      ),
    }));
    setSelectedRepoName(repo.name);
  }

  function handleResetDemo() {
    setLinkedConfig(null);
    setSyncError('');
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setWorkspace(createDemoWorkspace());
    setSelectedRepoName(null);
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      {/* Subtle radial glow backdrop */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-gradient-to-b from-emerald-500/8 via-sky-500/4 to-transparent" />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 shadow-inner shadow-emerald-500/20">
              <GitBranch className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">GitPulse</h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  {workspace.sourceType === 'github' ? (
                    <Github className="h-3 w-3" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {workspace.sourceType === 'github' ? 'GitHub Linked' : 'Demo Telemetry'}
                </span>
              </div>
              <p className="font-mono text-xs text-slate-400">
                Source: <span className="text-slate-200">{workspace.sourceLabel}</span> · Updated{' '}
                {formatExactTimestamp(workspace.fetchedAt)}
                {workspace.rateRemaining ? ` · API quota ${workspace.rateRemaining}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {workspace.sourceType !== 'demo' && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Unlink / Demo
              </button>
            )}

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isSyncing}
              title="Sync latest repos, PRs, pushes, and commits"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white disabled:opacity-60"
            >
              {isSyncing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {isSyncing ? 'Syncing...' : 'Refresh'}
            </button>

            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              {workspace.sourceType === 'github' ? 'Switch GitHub' : 'Link GitHub / Import'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Dashboard Content */}
      <main className="relative mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {syncError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            GitHub sync warning: {syncError}
          </div>
        )}

        {workspace.sourceType === 'github' && !workspace.hasToken && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <span>
              Showing <strong>public repositories only</strong> for{' '}
              <span className="font-mono">{workspace.sourceLabel}</span>. Private repositories are
              hidden by GitHub unless you link a Personal Access Token (PAT) with{' '}
              <code className="rounded bg-amber-500/20 px-1 py-0.5 font-mono">repo</code> scope.
            </span>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="shrink-0 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-100 transition hover:bg-amber-500/30"
            >
              Add GitHub Token
            </button>
          </div>
        )}

        <KpiCards
          repos={visibleRepos}
          pullRequests={visiblePullRequests}
          pushes={visiblePushes}
          commits={visibleCommits}
          selectedRepoName={selectedRepoName}
        />

        <ActivityCharts repos={visibleRepos} />

        <RepoTable
          repos={workspace.repos}
          selectedRepoName={selectedRepoName}
          onSelectRepo={setSelectedRepoName}
        />

        <ActivityFeed
          commits={visibleCommits}
          pullRequests={visiblePullRequests}
          pushes={visiblePushes}
        />
      </main>

      <ConnectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onLoadWorkspace={handleLoadWorkspace}
        onAppendLocalRepo={handleAppendLocalRepo}
        initialOwner={linkedConfig?.owner || ''}
      />
    </div>
  );
}
