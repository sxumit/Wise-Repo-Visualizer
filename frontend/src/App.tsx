import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookText,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Loader2,
  Menu,
  Network,
  Play,
  Search,
  Star,
  Workflow,
  X,
} from 'lucide-react';
import MindMapView from './components/MindMapView';
import FlowchartView from './components/FlowchartView';
import SummaryView from './components/SummaryView';
import type { AnalyzeResponse } from './types';

type ActiveTab = 'mindmap' | 'architecture' | 'summary';

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  (import.meta.env.DEV ? 'http://localhost:8000' : '');

const EXAMPLE_REPOS = [
  { label: 'fastapi/fastapi', url: 'https://github.com/fastapi/fastapi' },
  { label: 'shadcn-ui/ui', url: 'https://github.com/shadcn-ui/ui' },
  { label: 'pallets/flask', url: 'https://github.com/pallets/flask' },
];

const LOADING_STAGES = [
  {
    label: 'Fetching repository structure...',
    detail: 'Reading filtered file tree, README, and root manifests from GitHub',
  },
  {
    label: 'Analyzing architecture with WISE...',
    detail: 'Mapping layers, modules, and system relationships with Gemini AI',
  },
  {
    label: 'Preparing interactive visuals...',
    detail: 'Building mind map and system architecture diagram',
  },
];

const FAQ_ITEMS = [
  {
    q: 'What repositories does WISE support?',
    a: 'WISE works with any public GitHub repository—Python, TypeScript, JavaScript, Go, Rust, Java, and more. It automatically strips build noise and prioritizes core source files and manifests.',
  },
  {
    q: 'Do you store any source code or require login?',
    a: 'No. WISE is strictly read-only with no database, no user accounts, and no source code stored on disk.',
  },
  {
    q: 'Can I export the generated diagrams?',
    a: 'Yes. Both the interactive Mind Map and System Architecture Diagram export as standalone SVG files, and you can copy the raw Mermaid code with one click.',
  },
  {
    q: 'How large of a repository can be analyzed?',
    a: 'WISE fetches the full recursive Git tree, excludes noise like node_modules, lockfiles, and binaries, prioritizes up to 300 relevant paths, and reads README plus up to two key manifest files.',
  },
];

function formatStars(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count >= 100000 ? 0 : 1)}k`;
  }
  return count.toLocaleString();
}

export default function App() {
  const [repoUrl, setRepoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('mindmap');
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!loading) {
      setLoadingStage(0);
      return;
    }

    const stage1Timer = window.setTimeout(() => setLoadingStage(1), 1900);
    const stage2Timer = window.setTimeout(() => setLoadingStage(2), 6800);

    return () => {
      window.clearTimeout(stage1Timer);
      window.clearTimeout(stage2Timer);
    };
  }, [loading]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setExamplesOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const focusAnalyzer = () => {
    setMenuOpen(false);
    setExamplesOpen(false);
    document.getElementById('analyzer')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => inputRef.current?.focus(), 350);
  };

  const runAnalysis = async (targetUrl: string) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setError('Please enter a public GitHub repository URL.');
      return;
    }

    setError(null);
    setLoading(true);
    setLoadingStage(0);
    setExamplesOpen(false);
    setMenuOpen(false);

    try {
      const response = await fetch(`${API_BASE}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo_url: trimmed }),
      });

      const data = (await response.json().catch(() => null)) as
        | (AnalyzeResponse & { detail?: string })
        | null;

      if (!response.ok) {
        const message =
          data?.detail || `Request failed with status ${response.status}. Please try again.`;
        throw new Error(message);
      }

      if (!data?.repo || !data?.analysis) {
        throw new Error('Unexpected response format received from server.');
      }

      setLoadingStage(2);
      setResult(data);
      setActiveTab('mindmap');
      window.setTimeout(() => {
        document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch (err) {
      if (err instanceof TypeError && err.message.toLowerCase().includes('fetch')) {
        setError(
          API_BASE
            ? `Could not connect to the WISE backend at ${API_BASE}. Check that the backend is live and CORS_ORIGINS allows this site.`
            : 'Could not reach the WISE backend API (/api/analyze). Set VITE_API_URL on the frontend project and redeploy.'
        );
      } else {
        setError(err instanceof Error ? err.message : 'Something went wrong while analyzing.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAnalysis(repoUrl);
  };

  const handleExampleClick = (url: string) => {
    setRepoUrl(url);
    void runAnalysis(url);
  };

  const openCapabilityTab = (tab: ActiveTab) => {
    if (result) {
      setActiveTab(tab);
      document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      focusAnalyzer();
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f5] text-[#141413]">
      {/* =================================================================
          TOP NAVIGATION BAR (Reference Pill Nav + Centered Mark)
         ================================================================= */}
      <header className="sticky top-0 z-40 border-b border-[#ece9e0] bg-[#faf9f5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
          {/* Left Pill Links */}
          <nav className="hidden items-center gap-2 lg:flex">
            <a
              href="#top"
              className="rounded-full border border-[#e4e1d7] bg-[#f5f3ed] px-4 py-1.5 text-[13px] font-medium text-[#141413] transition hover:bg-[#e9e6dc]"
            >
              Overview
            </a>
            <a
              href="#capabilities"
              className="inline-flex items-center gap-1 rounded-full border border-[#e4e1d7] bg-[#f5f3ed] px-4 py-1.5 text-[13px] font-medium text-[#141413] transition hover:bg-[#e9e6dc]"
            >
              <span>Capabilities</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#6c6a61]" />
            </a>
            <a
              href="#workflow"
              className="inline-flex items-center gap-1 rounded-full border border-[#e4e1d7] bg-[#f5f3ed] px-4 py-1.5 text-[13px] font-medium text-[#141413] transition hover:bg-[#e9e6dc]"
            >
              <span>Architecture</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#6c6a61]" />
            </a>
            <a
              href="#faq"
              className="inline-flex items-center gap-1 rounded-full border border-[#e4e1d7] bg-[#f5f3ed] px-4 py-1.5 text-[13px] font-medium text-[#141413] transition hover:bg-[#e9e6dc]"
            >
              <span>FAQ</span>
            </a>
          </nav>

          {/* Centered Brand Mark (Matches Reference Center Emblem) */}
          <a
            href="#top"
            className="inline-flex items-center gap-2 lg:absolute lg:left-1/2 lg:-translate-x-1/2"
          >
            <img
              src="/wise-logo2.png"
              alt="WISE logo"
              className="h-6 w-6 object-contain"
            />
            <span className="font-serif text-[20px] font-medium tracking-[-0.02em] text-[#141413]">
              WISE
            </span>
          </a>

          {/* Right Pill Actions + Search + Menu */}
          <div className="flex items-center gap-2">
            <div ref={dropdownRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setExamplesOpen((o) => !o)}
                className="inline-flex items-center gap-1 rounded-full border border-[#e4e1d7] bg-[#f5f3ed] px-4 py-1.5 text-[13px] font-medium text-[#141413] transition hover:bg-[#e9e6dc]"
              >
                <span>Examples</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#6c6a61]" />
              </button>

              {examplesOpen && (
                <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-[#e4e1d7] bg-[#faf9f5] p-1.5 shadow-[0_14px_40px_rgba(20,20,19,0.08)]">
                  {EXAMPLE_REPOS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => handleExampleClick(sample.url)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left font-mono text-xs text-[#141413] transition hover:bg-[#eeebe2]"
                    >
                      <span>{sample.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#6c6a61]" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={focusAnalyzer}
              className="hidden items-center gap-1.5 rounded-full border border-[#141413] bg-[#141413] px-4 py-1.5 text-[13px] font-medium text-[#faf9f5] transition hover:bg-[#2b2a27] sm:inline-flex"
            >
              <span>Analyze Repo</span>
            </button>

            <button
              type="button"
              onClick={focusAnalyzer}
              aria-label="Focus repository URL input"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e4e1d7] bg-[#f5f3ed] text-[#141413] transition hover:bg-[#e9e6dc]"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e4e1d7] bg-[#f5f3ed] text-[#141413] transition hover:bg-[#e9e6dc]"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Slide-down Parchment Menu */}
        {menuOpen && (
          <div className="border-t border-[#e4e1d7] bg-[#faf9f5] px-6 py-5 shadow-lg">
            <div className="mx-auto flex max-w-[1320px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <a
                  href="#top"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full bg-[#f3f1ea] px-4 py-2 text-sm text-[#141413] hover:bg-[#e7e4db]"
                >
                  Overview
                </a>
                <a
                  href="#capabilities"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full bg-[#f3f1ea] px-4 py-2 text-sm text-[#141413] hover:bg-[#e7e4db]"
                >
                  Capabilities
                </a>
                <a
                  href="#workflow"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full bg-[#f3f1ea] px-4 py-2 text-sm text-[#141413] hover:bg-[#e7e4db]"
                >
                  Architecture
                </a>
                <a
                  href="#faq"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full bg-[#f3f1ea] px-4 py-2 text-sm text-[#141413] hover:bg-[#e7e4db]"
                >
                  FAQ
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#6c6a61]">Quick demo:</span>
                {EXAMPLE_REPOS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => handleExampleClick(sample.url)}
                    className="rounded-full border border-[#dcd8cd] px-3 py-1 font-mono text-xs text-[#141413] hover:bg-[#e7e4db]"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* =================================================================
          THIN HALFTONE TEXTURE STRIP (Directly Matches Screenshot 1 Top)
         ================================================================= */}
      <div className="halftone-banner relative h-14 w-full overflow-hidden border-b border-[#252524]">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-end px-4 sm:px-8">
          <button
            type="button"
            onClick={focusAnalyzer}
            title="Jump to analyzer"
            aria-label="Jump to analyzer"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/30 bg-black/50 text-white transition hover:bg-black/80"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
          </button>
        </div>
      </div>

      {/* =================================================================
          EDITORIAL SERIF STATEMENT (Matches Screenshot 2 Top)
         ================================================================= */}
      <section id="top" className="mx-auto max-w-[1360px] px-4 pb-8 pt-12 sm:px-8 sm:pt-16">
        <p className="max-w-5xl font-serif text-[28px] font-normal leading-[1.2] tracking-[-0.025em] text-[#141413] sm:text-[38px] lg:text-[44px]">
          Software architecture shapes how developers build and reason about systems. WISE turns
          any public GitHub repository into a clear, navigable visual map.
        </p>
      </section>

      {/* =================================================================
          MATTE-BLACK FEATURE SHOWCASE + ANALYZER (Matches Screenshot 2)
         ================================================================= */}
      <section id="analyzer" className="mx-auto max-w-[1360px] px-4 pb-16 sm:px-8">
        <div className="relative overflow-hidden rounded-xl bg-[#060606] px-6 py-20 text-center text-[#faf9f5] sm:px-12 sm:py-24">
          {/* Textured halftone arch peeking up from bottom edge */}
          <div
            aria-hidden="true"
            className="halftone-arch pointer-events-none absolute inset-x-0 -bottom-24 h-[340px]"
          />

          <div className="relative mx-auto max-w-3xl">
            <h1 className="font-serif text-[46px] font-normal leading-[1.03] tracking-[-0.03em] text-[#faf9f5] sm:text-[64px] lg:text-[74px]">
              Mind Maps
              <br />
              and Architecture
            </h1>

            <p className="mx-auto mt-6 max-w-lg text-sm leading-6 text-[#d5d2c9] sm:text-[15px]">
              Instant structural insight for coding, code review, and technical onboarding.
            </p>

            {/* Clean Embedded URL Analyzer Bar */}
            <form
              onSubmit={handleSubmit}
              className="mx-auto mt-10 flex max-w-2xl flex-col gap-2.5 rounded-xl border border-white/15 bg-[#121211]/90 p-2 backdrop-blur-sm sm:flex-row"
            >
              <input
                ref={inputRef}
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/owner/repository"
                disabled={loading}
                aria-label="GitHub repository URL"
                className="h-11 flex-1 rounded-lg bg-[#faf9f5] px-4 font-mono text-sm text-[#141413] placeholder:text-[#7c7970] focus:outline-none focus:ring-2 focus:ring-[#d97757]/60 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#e7e4db] px-6 text-sm font-medium text-[#141413] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <span>Analyze</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Example Chips */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-[#9e9a90]">Try an example:</span>
              {EXAMPLE_REPOS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  disabled={loading}
                  onClick={() => handleExampleClick(sample.url)}
                  className="rounded-full border border-white/20 bg-white/[0.06] px-3 py-1 font-mono text-[11px] text-[#eae7de] transition hover:border-white/45 hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Error Banner */}
        {error && !loading && (
          <div className="mx-auto mt-6 flex max-w-3xl items-start gap-3 rounded-xl border border-[#d6b7a4] bg-[#f7efe8] p-4 text-sm text-[#141413]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#a14d2c]" />
            <div className="flex-1">
              <p className="font-semibold">Analysis failed</p>
              <p className="mt-0.5 text-xs leading-5 text-[#4d4c47]">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded p-1 text-[#6c6a61] hover:bg-[#e7e4db] hover:text-[#141413]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Loading Progress Panel */}
        {loading && (
          <div className="mx-auto mt-8 max-w-xl overflow-hidden rounded-2xl border border-[#e4e1d7] bg-[#f3f1ea]">
            <div className="flex items-center gap-3 border-b border-[#e4e1d7] px-5 py-3.5">
              <img
                src="/wise-logo2.png"
                alt="WISE logo"
                className="h-6 w-6 animate-pulse object-contain"
              />
              <span className="text-xs font-medium text-[#6c6a61]">
                Analyzing repository with WISE...
              </span>
            </div>

            <div className="h-1 w-full bg-[#e4e1d7]">
              <div
                className="animate-pulse-bar h-full bg-[#141413] transition-all duration-700"
                style={{ width: `${Math.min(100, (loadingStage + 1) * 33)}%` }}
              />
            </div>

            <div className="divide-y divide-[#e4e1d7]">
              {LOADING_STAGES.map((stage, index) => {
                const isDone = index < loadingStage;
                const isActive = index === loadingStage;
                return (
                  <div
                    key={stage.label}
                    className={`flex items-start gap-3 px-5 py-4 transition ${isActive ? 'bg-[#faf9f5]' : 'opacity-65'
                      }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4 text-[#141413]" />
                      ) : isActive ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#141413]" />
                      ) : (
                        <span className="block h-4 w-4 rounded-full border border-[#b9b4a6]" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#141413]">{stage.label}</p>
                      <p className="mt-0.5 text-xs text-[#6c6a61]">{stage.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Results Workspace */}
        {result && !loading && (
          <div id="results" className="mt-10 scroll-mt-20 space-y-5">
            {/* Repo Metadata Header */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#e4e1d7] bg-[#f3f1ea] p-6 sm:flex-row sm:items-center">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="truncate font-serif text-3xl font-normal tracking-[-0.02em] text-[#141413]">
                    {result.analysis.project_name}
                  </h2>
                  <a
                    href={result.repo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#d8d4c9] bg-[#faf9f5] px-3 py-1 font-mono text-xs text-[#141413] transition hover:bg-[#e7e4db]"
                  >
                    <span>{result.repo.full_name}</span>
                    <ExternalLink className="h-3 w-3 text-[#6c6a61]" />
                  </a>
                </div>
                <p className="text-sm text-[#4d4c47]">{result.analysis.tagline}</p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#dbd7cc] bg-[#faf9f5] px-3 py-1 font-mono text-xs text-[#141413]">
                  <Star className="h-3.5 w-3.5 text-[#6c6a61]" />
                  <span>{formatStars(result.repo.stars)}</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#dbd7cc] bg-[#e7e4db] px-3 py-1 font-mono text-xs text-[#141413]">
                  <span>{result.repo.language}</span>
                </div>
              </div>
            </div>

            {/* Warm Segmented Pill Tab Bar */}
            <div
              role="tablist"
              aria-label="Analysis views"
              className="flex flex-wrap items-center gap-1.5 rounded-full border border-[#e4e1d7] bg-[#f3f1ea] p-1 sm:w-fit"
            >
              {(
                [
                  { id: 'mindmap', label: 'Mind Map', icon: Network },
                  { id: 'architecture', label: 'Architecture Diagram', icon: Workflow },
                  { id: 'summary', label: 'Summary', icon: BookText },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition sm:flex-none ${isActive
                        ? 'bg-[#141413] text-[#faf9f5]'
                        : 'text-[#4d4c47] hover:bg-[#e7e4db] hover:text-[#141413]'
                      }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div>
              {activeTab === 'mindmap' && (
                <MindMapView
                  markdown={result.analysis.mindmap_markdown}
                  repoName={result.repo.name}
                />
              )}
              {activeTab === 'architecture' && (
                <FlowchartView
                  code={result.analysis.flowchart_mermaid}
                  repoName={result.repo.name}
                />
              )}
              {activeTab === 'summary' && (
                <SummaryView analysis={result.analysis} repo={result.repo} />
              )}
            </div>
          </div>
        )}
      </section>

      {/* =================================================================
          SIGNATURE 3-COLUMN EDITORIAL CARDS (Direct Match to Screenshot 1)
         ================================================================= */}
      <section id="capabilities" className="mx-auto max-w-[1360px] px-4 pb-20 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Card 1 */}
          <article className="flex min-h-[430px] flex-col justify-between rounded-2xl bg-[#f3f1ea] p-7 sm:p-8">
            <div>
              <div className="flex items-center gap-2.5 text-xs text-[#6c6a61]">
                <span className="inline-flex h-5 items-center rounded-full bg-[#e4e1d7] px-2 text-[10px] font-bold tracking-widest text-[#141413]">
                  •••
                </span>
                <span>Structure</span>
                <span>Interactive</span>
              </div>

              <h3 className="mt-5 text-[24px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#141413]">
                Interactive Mind Maps
              </h3>
              <p className="mt-3.5 text-[14.5px] leading-[1.6] text-[#3f3e39]">
                Collapsible branching diagrams built with Markmap that organize any repository by
                architecture layers, core modules, and entry points rather than raw folder dumps.
              </p>
            </div>

            <div className="mt-10">
              <div className="flex items-center justify-between border-t border-[#dbd7cc] py-3 text-xs">
                <span className="font-medium text-[#141413]">Controls</span>
                <span className="flex items-center gap-3 text-[#4d4c47]">
                  <span className="inline-flex items-center gap-1">
                    Zoom <ArrowRight className="h-3 w-3" />
                  </span>
                  <span className="inline-flex items-center gap-1">
                    Collapse <ArrowRight className="h-3 w-3" />
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#dbd7cc] py-3 text-xs">
                <span className="font-medium text-[#141413]">Vector Export</span>
                <span className="inline-flex items-center gap-1 text-[#4d4c47]">
                  SVG <ArrowDown className="h-3 w-3" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => openCapabilityTab('mindmap')}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#e7e4db] py-2.5 text-[13.5px] font-medium text-[#141413] transition hover:bg-[#dcd8cd]"
              >
                <span>Explore mind map</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>

          {/* Card 2 */}
          <article className="flex min-h-[430px] flex-col justify-between rounded-2xl bg-[#f3f1ea] p-7 sm:p-8">
            <div>
              <div className="flex items-center gap-2.5 text-xs text-[#6c6a61]">
                <span className="inline-flex h-5 items-center rounded-full bg-[#e4e1d7] px-2 text-[10px] font-bold tracking-widest text-[#141413]">
                  •••
                </span>
                <span>Systems</span>
                <span>Mermaid</span>
              </div>

              <h3 className="mt-5 text-[24px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#141413]">
                System Architecture Diagrams
              </h3>
              <p className="mt-3.5 text-[14.5px] leading-[1.6] text-[#3f3e39]">
                Layered visual diagrams grouping frontend, backend, core logic, and external APIs
                into clean subgraphs so data and control flow read at a glance.
              </p>
            </div>

            <div className="mt-10">
              <div className="flex items-center justify-between border-t border-[#dbd7cc] py-3 text-xs">
                <span className="font-medium text-[#141413]">Source Code</span>
                <span className="inline-flex items-center gap-1 text-[#4d4c47]">
                  Inspect <ArrowUpRight className="h-3 w-3" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => openCapabilityTab('architecture')}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#e7e4db] py-2.5 text-[13.5px] font-medium text-[#141413] transition hover:bg-[#dcd8cd]"
              >
                <span>Explore architecture</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>

          {/* Card 3 */}
          <article className="flex min-h-[430px] flex-col justify-between rounded-2xl bg-[#f3f1ea] p-7 sm:p-8">
            <div>
              <div className="flex items-center gap-2.5 text-xs text-[#6c6a61]">
                <span className="inline-flex h-5 items-center rounded-full bg-[#e4e1d7] px-2 text-[10px] font-bold tracking-widest text-[#141413]">
                  •••
                </span>
                <span>Synthesis</span>
                <span>Gemini AI</span>
              </div>

              <h3 className="mt-5 text-[24px] font-semibold leading-[1.18] tracking-[-0.02em] text-[#141413]">
                Structured Codebase Summaries
              </h3>
              <p className="mt-3.5 text-[14.5px] leading-[1.6] text-[#3f3e39]">
                Concise architectural overviews, grounded tech stack detection from real manifests,
                and curated entry-point cards linked directly to source files on GitHub.
              </p>
            </div>

            <div className="mt-10">
              <div className="flex items-center justify-between border-t border-[#dbd7cc] py-3 text-xs">
                <span className="font-medium text-[#141413]">Details</span>
                <span className="flex items-center gap-3 text-[#4d4c47]">
                  <span className="inline-flex items-center gap-1">
                    Stack <ArrowRight className="h-3 w-3" />
                  </span>
                  <span className="inline-flex items-center gap-1">
                    Modules <ArrowRight className="h-3 w-3" />
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#dbd7cc] py-3 text-xs">
                <span className="font-medium text-[#141413]">GitHub Links</span>
                <span className="inline-flex items-center gap-1 text-[#4d4c47]">
                  Open <ArrowUpRight className="h-3 w-3" />
                </span>
              </div>
              <button
                type="button"
                onClick={() => openCapabilityTab('summary')}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#e7e4db] py-2.5 text-[13.5px] font-medium text-[#141413] transition hover:bg-[#dcd8cd]"
              >
                <span>Explore summary</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* =================================================================
          HOW IT WORKS (Clean Editorial Hairline Index)
         ================================================================= */}
      <section id="workflow" className="border-t border-[#e4e1d7] bg-[#faf9f5] py-20">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#6c6a61]">
              How It Works
            </p>
            <h2 className="mt-3 font-serif text-3xl font-normal tracking-[-0.025em] text-[#141413] sm:text-4xl">
              From raw repository tree to visual clarity in three steps.
            </h2>
          </div>

          <div className="mt-12 grid gap-8 border-t border-[#d8d4c9] pt-10 md:grid-cols-3">
            <div>
              <span className="font-serif text-3xl italic text-[#6c6a61]">01</span>
              <h3 className="mt-3 text-lg font-semibold tracking-[-0.015em] text-[#141413]">
                Paste Public Repo URL
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#4d4c47]">
                Enter any public GitHub repository URL or select one of the example projects to
                begin immediately—no authentication required.
              </p>
            </div>

            <div>
              <span className="font-serif text-3xl italic text-[#6c6a61]">02</span>
              <h3 className="mt-3 text-lg font-semibold tracking-[-0.015em] text-[#141413]">
                Structure &amp; AI Analysis
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#4d4c47]">
                WISE fetches the recursive tree, filters noise and lockfiles, reads key manifests,
                and generates structured architectural output with Gemini.
              </p>
            </div>

            <div>
              <span className="font-serif text-3xl italic text-[#6c6a61]">03</span>
              <h3 className="mt-3 text-lg font-semibold tracking-[-0.015em] text-[#141413]">
                Explore &amp; Export Visuals
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#4d4c47]">
                Navigate the collapsible mind map, inspect the layered Mermaid diagram, review key
                modules, or download standalone SVGs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          FAQ SECTION (Editorial Serif + Soft Parchment Accordions)
         ================================================================= */}
      <section id="faq" className="border-t border-[#e4e1d7] bg-[#faf9f5] py-20">
        <div className="mx-auto grid max-w-[1360px] gap-10 px-4 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-serif text-3xl font-normal tracking-[-0.025em] text-[#141413] sm:text-4xl">
              Frequently asked questions
            </h2>
            <p className="mt-3 text-sm text-[#6c6a61]">Clear answers about how WISE works.</p>
          </div>

          <div className="space-y-3 lg:col-span-7">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-xl border border-[#e4e1d7] bg-[#f3f1ea]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <span className="text-[15px] font-medium text-[#141413]">{item.q}</span>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 text-[#6c6a61] transition-transform duration-200 ${isOpen ? 'rotate-90 text-[#141413]' : ''
                        }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#e4e1d7] bg-[#faf9f5] px-5 py-4 text-sm leading-6 text-[#4d4c47]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================
          WARM PARCHMENT FOOTER
         ================================================================= */}
      <footer className="border-t border-[#e4e1d7] bg-[#f3f1ea]">
        <div className="mx-auto max-w-[1360px] px-4 py-14 sm:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/wise-logo2.png"
                  alt="WISE logo"
                  className="h-7 w-7 object-contain"
                />
                <span className="font-serif text-xl font-medium tracking-[-0.02em] text-[#141413]">
                  WISE
                </span>
              </div>
              <p className="text-xs leading-5 text-[#6c6a61]">
                Visual repository intelligence for developers.
              </p>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                Capabilities
              </h3>
              <ul className="space-y-2 text-xs text-[#4d4c47]">
                <li>
                  <a href="#capabilities" className="transition hover:text-[#141413]">
                    Interactive Mind Maps
                  </a>
                </li>
                <li>
                  <a href="#capabilities" className="transition hover:text-[#141413]">
                    Architecture Diagrams
                  </a>
                </li>
                <li>
                  <a href="#capabilities" className="transition hover:text-[#141413]">
                    Codebase Summaries
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                Built With
              </h3>
              <ul className="space-y-2 text-xs text-[#4d4c47]">
                <li>GitHub REST API</li>
                <li>Open AI</li>
                <li>Markmap &amp; Mermaid.js</li>
                <li>React &amp; FastAPI</li>
              </ul>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
                Project Info
              </h3>
              <ul className="space-y-2 text-xs text-[#4d4c47]">
                <li>
                  <a href="#workflow" className="transition hover:text-[#141413]">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#faq" className="transition hover:text-[#141413]">
                    Supported Public Repos
                  </a>
                </li>
                <li className="text-[#6c6a61]">
                  Privacy Note: Public repos only, no code stored.
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-2 border-t border-[#d8d4c9] pt-6 text-xs text-[#6c6a61] sm:flex-row">
            <p>&copy; 2026 WISE. All rights reserved.</p>
            <p>Built for fast codebase comprehension</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
