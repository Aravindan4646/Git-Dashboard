import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Github, Loader2, Terminal, X } from 'lucide-react';
import { fetchGitHubWorkspace, parseGitLogToRepo } from '../services/gitService.js';

const GIT_LOG_CMD = 'git log -n 40 --pretty=format:"%H|%an|%ae|%aI|%s"';

export default function ConnectModal({
  isOpen,
  onClose,
  onLoadWorkspace,
  onAppendLocalRepo,
  initialOwner = '',
}) {
  const [mode, setMode] = useState('github');

  // GitHub form
  const [owner, setOwner] = useState(initialOwner);
  const [token, setToken] = useState('');
  const [rememberToken, setRememberToken] = useState(true);
  const [maxRepos, setMaxRepos] = useState(12);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && initialOwner) {
      setOwner(initialOwner);
    }
  }, [isOpen, initialOwner]);

  // Local git log form
  const [repoName, setRepoName] = useState('');
  const [branch, setBranch] = useState('main');
  const [language, setLanguage] = useState('TypeScript');
  const [openPrs, setOpenPrs] = useState(2);
  const [mergedPrs, setMergedPrs] = useState(14);
  const [pushCount, setPushCount] = useState(24);
  const [logText, setLogText] = useState('');
  const [copiedCmd, setCopiedCmd] = useState(false);

  if (!isOpen) return null;

  async function handleGitHubSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const workspace = await fetchGitHubWorkspace({ owner, token, maxRepos });
      onLoadWorkspace(workspace, { owner, token, maxRepos, rememberToken });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to sync from GitHub.');
    } finally {
      setLoading(false);
    }
  }

  function handleLocalSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const parsed = parseGitLogToRepo({
        repoName,
        branch,
        language,
        openPrs,
        mergedPrs,
        pushCount,
        logText,
      });
      onAppendLocalRepo(parsed);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to parse git log.');
    }
  }

  function copyCmd() {
    navigator.clipboard?.writeText(GIT_LOG_CMD);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1500);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-800 bg-[#0d1422] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">Connect Git Data Source</h2>
            <p className="text-xs text-slate-400">
              Sync live repositories from GitHub or import a local repository&apos;s git log
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 border-b border-slate-800/80 bg-slate-900/40 p-3">
          <button
            type="button"
            onClick={() => {
              setMode('github');
              setError('');
            }}
            className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition ${
              mode === 'github'
                ? 'bg-slate-800 text-white ring-1 ring-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Github className="h-4 w-4" />
            Live GitHub Sync
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('local');
              setError('');
            }}
            className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition ${
              mode === 'local'
                ? 'bg-slate-800 text-white ring-1 ring-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="h-4 w-4" />
            Import Local Git Log
          </button>
        </div>

        {error && (
          <div className="mx-5 mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {mode === 'github' ? (
          <form onSubmit={handleGitHubSubmit} className="space-y-4 p-5">
            <div>
              <label className="block text-xs font-medium text-slate-300">
                GitHub Username or Organization
              </label>
              <input
                type="text"
                required
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="e.g. vercel, facebook, torvalds, or your handle"
                className="mt-1.5 w-full rounded-xl border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500/60"
              />
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                <span>Quick try:</span>
                {['vercel', 'facebook', 'vitejs', 'tailwindlabs'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setOwner(preset)}
                    className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-slate-300 hover:border-slate-700 hover:text-white"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Max Repositories to Fetch ({maxRepos})
                </label>
                <input
                  type="range"
                  min={2}
                  max={30}
                  value={maxRepos}
                  onChange={(e) => setMaxRepos(Number(e.target.value))}
                  className="mt-2.5 w-full accent-emerald-400"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-300">
                    Personal Access Token (Required for Private Repos)
                  </label>
                  <a
                    href="https://github.com/settings/tokens/new?scopes=repo,read:user&description=GitPulse%20Dashboard"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
                  >
                    Create token <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ghp_... (select 'repo' scope for private repos)"
                  className="mt-1.5 w-full rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500/60"
                />
                <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-400">
                  <input
                    type="checkbox"
                    checked={rememberToken}
                    onChange={(e) => setRememberToken(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 accent-emerald-400"
                  />
                  Remember token in this browser for auto-sync
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-800/80 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {loading ? 'Fetching GitHub Telemetry...' : 'Sync Repositories'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleLocalSubmit} className="space-y-3.5 p-5">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-400">
                  Run this inside any local git repository and paste the output below:
                </span>
                <button
                  type="button"
                  onClick={copyCmd}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-700"
                >
                  {copiedCmd ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedCmd ? 'Copied' : 'Copy'}
                </button>
              </div>
              <code className="mt-1.5 block overflow-x-auto font-mono text-[11px] text-emerald-300">
                {GIT_LOG_CMD}
              </code>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300">Repo Name</label>
                <input
                  type="text"
                  required
                  value={repoName}
                  onChange={(e) => setRepoName(e.target.value)}
                  placeholder="my-service"
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-300">Branch</label>
                <input
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-300">Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60"
                >
                  {['TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Java', 'C++'].map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-300">Open PRs</label>
                <input
                  type="number"
                  min={0}
                  value={openPrs}
                  onChange={(e) => setOpenPrs(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-300">Merged PRs</label>
                <input
                  type="number"
                  min={0}
                  value={mergedPrs}
                  onChange={(e) => setMergedPrs(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-300">Push Count</label>
                <input
                  type="number"
                  min={0}
                  value={pushCount}
                  onChange={(e) => setPushCount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300">
                Paste Git Log Output
              </label>
              <textarea
                rows={4}
                required
                value={logText}
                onChange={(e) => setLogText(e.target.value)}
                placeholder="9f81c2a...|Alex Rivera|alex@dev.io|2026-12-03T18:10:00+05:30|feat: initial dashboard metrics"
                className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-900/90 p-3 font-mono text-[11px] text-slate-200 placeholder-slate-600 outline-none focus:border-emerald-500/60"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-800/80 pt-3.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-800 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Add Repository to Dashboard
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
