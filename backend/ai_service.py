from __future__ import annotations

import os
import re
from pydantic import BaseModel, Field

from google import genai
from google.genai import types

from github_service import RepoData

MODEL_NAME = "gemini-3.5-flash-lite"


class AIServiceError(Exception):
    """Structured error from the AI analysis layer."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class KeyModule(BaseModel):
    path: str = Field(description="Relative file or folder path from the repository root")
    purpose: str = Field(description="Concise explanation of this module's role and responsibility")


class RepoAnalysis(BaseModel):
    project_name: str = Field(description="Human-readable name of the project")
    tagline: str = Field(description="A crisp 1-sentence summary of what the project does")
    overview: str = Field(
        description="2 to 3 concise paragraphs explaining the project purpose, architecture, and key design choices"
    )
    tech_stack: list[str] = Field(
        description="List of core languages, frameworks, libraries, and tools used in the repository"
    )
    key_modules: list[KeyModule] = Field(
        description="5 to 8 most important files or folders with their architectural purpose"
    )
    mindmap_markdown: str = Field(
        description=(
            "Valid nested Markdown using #, ##, ### headings and - bullet points crafted specifically "
            "for Markmap visualization. Organize conceptually by architecture layers, core modules, "
            "entry points, data/request flow, and tooling."
        )
    )
    flowchart_mermaid: str = Field(
        description=(
            "Valid Mermaid flowchart TD or flowchart LR syntax representing a high-level System Architecture "
            "Diagram organized into logical architectural layers using subgraph blocks where appropriate. "
            "All node and subgraph labels MUST be wrapped in double quotes with no code fences and no special characters."
        )
    )


def _strip_code_fences(text: str) -> str:
    cleaned = (text or "").replace("\r\n", "\n").strip()
    fence_match = re.match(r"^```[a-zA-Z0-9_-]*\s*\n(.*?)\n```$", cleaned, re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    # Also remove any stray leading/trailing triple backticks
    cleaned = re.sub(r"^```[a-zA-Z0-9_-]*\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def _sanitize_mermaid(code: str) -> str:
    cleaned = _strip_code_fences(code)
    lines = [line.rstrip() for line in cleaned.split("\n") if line.strip()]
    if not lines:
        return (
            "flowchart TD\n"
            '    subgraph Core["Core Application"]\n'
            '        A["Entry Point"] --> B["Core Modules"]\n'
            "    end\n"
            '    B --> C["Application Output"]'
        )

    first = lines[0].strip()
    if not first.startswith(("flowchart ", "graph ")):
        lines.insert(0, "flowchart TD")
    return "\n".join(lines)


def _sanitize_mindmap(md: str, fallback_title: str) -> str:
    cleaned = _strip_code_fences(md)
    if not cleaned:
        return f"# {fallback_title}\n## Core Structure\n- Source files"
    if not cleaned.startswith("#"):
        cleaned = f"# {fallback_title}\n\n{cleaned}"
    return cleaned


def _build_prompt(repo: RepoData) -> str:
    tree_text = "\n".join(repo.file_tree) if repo.file_tree else "(empty repository tree)"
    trunc_note = (
        f" (showing top {len(repo.file_tree)} of {repo.total_files_found} filtered files)"
        if repo.tree_truncated
        else f" ({len(repo.file_tree)} files)"
    )

    files_sections: list[str] = []
    for path, content in repo.key_files_content.items():
        files_sections.append(f"### File: {path}\n{content}")
    files_text = "\n\n".join(files_sections) if files_sections else "No README or manifest files available."

    topics_text = ", ".join(repo.topics) if repo.topics else "None listed"

    return f"""You are a senior software architect creating a visual onboarding guide for a GitHub repository.
Analyze the repository below and return structured output matching the required JSON schema.

## Repository Metadata
- Full Name: {repo.full_name}
- URL: {repo.url}
- Description: {repo.description or "No description provided"}
- Primary Language: {repo.language}
- Stars: {repo.stars}
- Default Branch: {repo.default_branch}
- Topics: {topics_text}

## Filtered File Tree{trunc_note}
{tree_text}

## Key File Contents (README and Manifests)
{files_text}

## Strict Formatting Rules
1. **overview**: Write 2 to 3 concise, informative paragraphs separated by blank lines. Explain what the project does, who uses it, and how the architecture is organized. Do not fabricate files that are not present in the file tree.
2. **tech_stack**: List 4 to 12 accurate technologies, frameworks, languages, or notable libraries grounded in the manifests, README, and file extensions.
3. **key_modules**: Pick 5 to 8 of the most important files or folders that actually exist in the repository tree above, explaining each one's concrete responsibility.
4. **mindmap_markdown**:
   - Designed specifically for Markmap (interactive collapsible mind map).
   - Start with a single `# Project Name` root heading.
   - Use 4 to 6 `##` branches representing **conceptual architecture layers** (for example: Core Purpose, Entry Points, Architecture Layers, Core Modules, Data & Configuration, Developer Tooling / Testing).
   - Under each branch, use concise `###` subheadings and/or `-` bullet points (keep depth readable, max 4 levels).
   - Highlight key files inline using backticks where helpful (e.g., `- HTTP Router (`app/main.py`)`).
   - Do NOT just dump a raw alphabetical list of file paths.
   - Do NOT wrap the output in markdown code fences.
5. **flowchart_mermaid** (High-Level System Architecture Diagram):
   - Produce a **System Architecture Diagram** (not a generic sequential flowchart) starting with `flowchart TD` or `flowchart LR`.
   - Organize components into logical architectural layers using Mermaid `subgraph` blocks where appropriate for this repository, for example:
     - `subgraph Client["Frontend UI"]`
     - `subgraph Server["Backend API"]`
     - `subgraph Core["Core Services and Logic"]`
     - `subgraph Data["Storage and External APIs"]`
     (Choose only the layers that accurately reflect the actual repository; 2 to 4 subgraphs total.)
   - Show clear directional relationships between entry points, modules, APIs, services, and data stores / external dependencies using 8 to 15 well-connected nodes grounded in the real file tree.
   - CRITICAL SYNTAX RULES:
     - Use simple alphanumeric IDs ONLY for both nodes and subgraphs (e.g., `Client`, `API`, `Router`, `CoreSvc`, `DB`). Never use spaces, hyphens, slashes, or dots in IDs.
     - Always declare subgraphs as `subgraph LayerId["Layer Label"]` and close every `subgraph` with `end`.
     - Wrap EVERY node label in double quotes, like `API["FastAPI Router"] --> GitSvc["GitHub Service"]`.
     - Inside double-quoted labels, NEVER use parentheses, square brackets, curly braces, semicolons, colons, backticks, angle brackets, ampersands, or nested quotes. Keep labels crisp and plain English.
     - Keep edge labels short and plain text like `-->|HTTP Request|` or `-->|Calls SDK|`.
     - Do NOT wrap the output in markdown code fences (` ```mermaid ` or ` ``` `).
"""


def analyze_repository(repo: RepoData) -> RepoAnalysis:
    """Call Gemini 2.5 Flash with Pydantic structured outputs to analyze a repository."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise AIServiceError(
            500,
            "GEMINI_API_KEY is not configured. Add it to backend/.env and restart the backend server.",
        )

    client = genai.Client(api_key=api_key)
    prompt = _build_prompt(repo)

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=RepoAnalysis,
                temperature=0.3,
            ),
        )
    except Exception as exc:
        msg = str(exc)
        lower = msg.lower()
        if "api_key" in lower or "api key" in lower or "unauthenticated" in lower:
            raise AIServiceError(401, "Invalid GEMINI_API_KEY. Please verify your key in backend/.env.")
        if "quota" in lower or "rate limit" in lower or "429" in lower or "resource_exhausted" in lower:
            raise AIServiceError(429, "Gemini API rate limit or quota reached. Please try again shortly.")
        raise AIServiceError(502, f"Gemini analysis failed: {msg}")

    # Prefer SDK-parsed Pydantic object; fallback to manual validation from text
    parsed: RepoAnalysis | None = None
    if getattr(response, "parsed", None) is not None:
        if isinstance(response.parsed, RepoAnalysis):
            parsed = response.parsed
        else:
            parsed = RepoAnalysis.model_validate(response.parsed)
    elif response.text:
        try:
            parsed = RepoAnalysis.model_validate_json(_strip_code_fences(response.text))
        except Exception as exc:
            raise AIServiceError(502, f"Failed to parse structured AI response: {exc}")

    if parsed is None:
        raise AIServiceError(502, "Gemini returned an empty response. Please try again.")

    parsed.mindmap_markdown = _sanitize_mindmap(parsed.mindmap_markdown, parsed.project_name or repo.name)
    parsed.flowchart_mermaid = _sanitize_mermaid(parsed.flowchart_mermaid)
    return parsed
