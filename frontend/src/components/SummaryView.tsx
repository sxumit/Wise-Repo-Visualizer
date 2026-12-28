import { ArrowUpRight, GitBranch } from 'lucide-react';
import type { RepoAnalysis, RepoMetadata } from '../types';

interface SummaryViewProps {
  analysis: RepoAnalysis;
  repo: RepoMetadata;
}

export default function SummaryView({ analysis, repo }: SummaryViewProps) {
  const paragraphs = analysis.overview
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="space-y-5">
      {/* Editorial Overview Card */}
      <section className="rounded-2xl bg-[#f3f1ea] p-7 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[#6c6a61]">
            <span className="inline-flex h-4 items-center rounded-full bg-[#e7e4db] px-1.5 text-[9px] font-bold leading-none text-[#141413]">
              •••
            </span>
            <span>Overview</span>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs text-[#6c6a61]">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#dbd7cc] bg-[#faf9f5] px-2.5 py-0.5 text-[#141413]">
              <GitBranch className="h-3 w-3 text-[#6c6a61]" />
              <span>{repo.default_branch}</span>
            </span>
            <span>
              {repo.analyzed_files}
              {repo.tree_truncated ? ` / ${repo.total_files}` : ''} files analyzed
            </span>
          </div>
        </div>

        <h2 className="mt-4 font-serif text-3xl font-normal tracking-[-0.02em] text-[#141413]">
          Project Overview
        </h2>

        <div className="mt-4 max-w-4xl space-y-4 text-[15px] leading-7 text-[#3f3e39]">
          {paragraphs.length > 0 ? (
            paragraphs.map((paragraph, idx) => <p key={idx}>{paragraph}</p>)
          ) : (
            <p>{analysis.overview}</p>
          )}
        </div>
      </section>

      {/* Tech Stack */}
      <section className="rounded-2xl bg-[#f3f1ea] p-7 sm:p-8">
        <div className="flex items-center gap-2.5 text-xs text-[#6c6a61]">
          <span className="inline-flex h-4 items-center rounded-full bg-[#e7e4db] px-1.5 text-[9px] font-bold leading-none text-[#141413]">
            •••
          </span>
          <span>Dependencies</span>
        </div>

        <h2 className="mt-4 font-serif text-2xl font-normal tracking-[-0.02em] text-[#141413]">
          Tech Stack
        </h2>

        <div className="mt-5 flex flex-wrap gap-2">
          {analysis.tech_stack.map((tech, idx) => (
            <span
              key={`${tech}-${idx}`}
              className="rounded-full border border-[#dbd7cc] bg-[#faf9f5] px-3.5 py-1.5 font-mono text-xs text-[#141413]"
            >
              {tech}
            </span>
          ))}
        </div>
      </section>

      {/* Key Modules */}
      <section className="rounded-2xl bg-[#f3f1ea] p-7 sm:p-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-xs text-[#6c6a61]">
            <span className="inline-flex h-4 items-center rounded-full bg-[#e7e4db] px-1.5 text-[9px] font-bold leading-none text-[#141413]">
              •••
            </span>
            <span>Repository Map</span>
          </div>
          <span className="font-mono text-xs text-[#6c6a61]">
            {analysis.key_modules.length} modules
          </span>
        </div>

        <h2 className="mt-4 font-serif text-2xl font-normal tracking-[-0.02em] text-[#141413]">
          Key Modules &amp; Entry Points
        </h2>

        <div className="mt-6 grid gap-3.5 sm:grid-cols-2">
          {analysis.key_modules.map((mod, idx) => {
            const cleanPath = mod.path.replace(/^\/+/, '');
            const githubHref = `${repo.url}/blob/${repo.default_branch}/${cleanPath}`;
            return (
              <a
                key={`${mod.path}-${idx}`}
                href={githubHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-xl border border-[#e4e1d7] bg-[#faf9f5] p-5 transition hover:border-[#b8b3a5]"
              >
                <div>
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <span className="break-all font-mono text-xs font-medium text-[#141413] group-hover:underline">
                      {mod.path}
                    </span>
                    <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6c6a61] transition group-hover:text-[#141413]" />
                  </div>
                  <p className="text-xs leading-5 text-[#4d4c47]">{mod.purpose}</p>
                </div>
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
}
