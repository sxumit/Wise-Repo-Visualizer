export interface KeyModule {
  path: string;
  purpose: string;
}

export interface RepoMetadata {
  owner: string;
  name: string;
  full_name: string;
  url: string;
  description: string;
  stars: number;
  language: string;
  default_branch: string;
  total_files: number;
  analyzed_files: number;
  tree_truncated: boolean;
}

export interface RepoAnalysis {
  project_name: string;
  tagline: string;
  overview: string;
  tech_stack: string[];
  key_modules: KeyModule[];
  mindmap_markdown: string;
  flowchart_mermaid: string;
}

export interface AnalyzeResponse {
  repo: RepoMetadata;
  analysis: RepoAnalysis;
}
