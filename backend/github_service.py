from __future__ import annotations

import os
import re
from dataclasses import dataclass, field
from typing import Optional
from urllib.parse import urlparse

import httpx

GITHUB_API_BASE = "https://api.github.com"
GITHUB_RAW_BASE = "https://raw.githubusercontent.com"

MAX_TREE_PATHS = 300
MAX_FILE_CHARS = 4000
MAX_MANIFEST_FILES = 2

EXCLUDED_DIRS = frozenset(
    {
        "node_modules",
        ".git",
        "dist",
        "build",
        "__pycache__",
        ".next",
        "vendor",
        ".venv",
        "venv",
        ".pytest_cache",
        ".mypy_cache",
        ".ruff_cache",
        ".turbo",
        ".nuxt",
        ".output",
        ".cache",
        "coverage",
    }
)

EXCLUDED_FILES = frozenset(
    {
        "package-lock.json",
        "yarn.lock",
        "pnpm-lock.yaml",
        "poetry.lock",
        "cargo.lock",
        "gemfile.lock",
        "composer.lock",
        "uv.lock",
        ".ds_store",
        "thumbs.db",
    }
)

EXCLUDED_EXTENSIONS = frozenset(
    {
        ".png",
        ".jpg",
        ".jpeg",
        ".gif",
        ".webp",
        ".svg",
        ".ico",
        ".bmp",
        ".tiff",
        ".avif",
        ".pdf",
        ".woff",
        ".woff2",
        ".ttf",
        ".eot",
        ".otf",
        ".mp3",
        ".mp4",
        ".wav",
        ".ogg",
        ".avi",
        ".mov",
        ".webm",
        ".zip",
        ".tar",
        ".gz",
        ".bz2",
        ".7z",
        ".rar",
        ".exe",
        ".dll",
        ".so",
        ".dylib",
        ".pyc",
        ".pyo",
        ".class",
        ".jar",
        ".war",
        ".db",
        ".sqlite",
        ".sqlite3",
        ".bin",
        ".dat",
        ".map",
        ".lock",
    }
)

MANIFEST_CANDIDATES = (
    "package.json",
    "pyproject.toml",
    "requirements.txt",
    "Cargo.toml",
    "go.mod",
    "Dockerfile",
)

# Priority directories placed earlier when capping very large repos
PRIORITY_SEGMENTS = (
    "src",
    "app",
    "lib",
    "pkg",
    "cmd",
    "internal",
    "api",
    "backend",
    "frontend",
    "server",
    "client",
    "core",
    "packages",
    "components",
    "modules",
    "services",
)

OWNER_REPO_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,98}[A-Za-z0-9])?$")


class GitHubServiceError(Exception):
    """Structured error carrying an HTTP status code and user-friendly message."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@dataclass
class RepoData:
    owner: str
    name: str
    full_name: str
    url: str
    description: str
    stars: int
    language: str
    default_branch: str
    topics: list[str] = field(default_factory=list)
    file_tree: list[str] = field(default_factory=list)
    total_files_found: int = 0
    tree_truncated: bool = False
    key_files_content: dict[str, str] = field(default_factory=dict)


def parse_github_url(repo_url: str) -> tuple[str, str]:
    """Parse (owner, repo) from a GitHub repository URL.

    Handles trailing slashes, .git suffixes, /tree/branch, /blob/..., query strings,
    and URLs missing an explicit https:// scheme.
    """
    raw = (repo_url or "").strip()
    if not raw:
        raise GitHubServiceError(400, "Please enter a GitHub repository URL.")

    # Normalize bare github.com/owner/repo inputs
    if not raw.startswith(("http://", "https://")):
        if raw.startswith(("github.com/", "www.github.com/")):
            raw = f"https://{raw}"
        elif re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/?", raw):
            raw = f"https://github.com/{raw}"
        else:
            raise GitHubServiceError(
                400,
                "Invalid GitHub URL. Use a format like https://github.com/owner/repo.",
            )

    parsed = urlparse(raw)
    host = (parsed.hostname or "").lower()
    if host not in {"github.com", "www.github.com"}:
        raise GitHubServiceError(
            400,
            "Only public github.com repository URLs are supported.",
        )

    parts = [p for p in parsed.path.split("/") if p]
    if len(parts) < 2:
        raise GitHubServiceError(
            400,
            "Incomplete GitHub URL. Please include both owner and repository name.",
        )

    owner = parts[0].strip()
    repo = parts[1].strip()

    if repo.endswith(".git"):
        repo = repo[:-4]

    if not owner or not repo or not OWNER_REPO_RE.match(owner) or not OWNER_REPO_RE.match(repo):
        raise GitHubServiceError(
            400,
            "Invalid GitHub owner or repository name in URL.",
        )

    return owner, repo


def _build_headers() -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "WISE/1.0",
    }
    token = os.getenv("GITHUB_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _is_excluded_path(path: str) -> bool:
    parts = path.split("/")
    for segment in parts[:-1]:
        if segment.lower() in EXCLUDED_DIRS:
            return True

    filename = parts[-1]
    lower_name = filename.lower()

    if lower_name in EXCLUDED_FILES or lower_name in EXCLUDED_DIRS:
        return True

    if lower_name.endswith(".min.js") or lower_name.endswith(".min.css"):
        return True

    _, ext = os.path.splitext(lower_name)
    if ext in EXCLUDED_EXTENSIONS:
        return True

    return False


def _path_priority(path: str) -> tuple[int, int, str]:
    """Rank paths so root files and core source modules survive the 300-path cap."""
    parts = path.split("/")
    depth = len(parts)
    first = parts[0].lower()
    lower = path.lower()

    # Tier 0: root README and manifests
    if depth == 1:
        if lower.startswith("readme") or path in MANIFEST_CANDIDATES:
            return (0, depth, lower)
        return (1, depth, lower)

    # Tier 2: primary source directories
    if first in PRIORITY_SEGMENTS:
        return (2, depth, lower)

    # Tier 4: deprioritize tests, docs, examples when tree is massive
    noisy_prefixes = ("test", "tests", "__tests__", "spec", "docs", "doc", "examples", "example", "fixtures", "benchmark", "benchmarks", "translations")
    if first in noisy_prefixes:
        return (4, depth, lower)

    # Tier 3: everything else
    return (3, depth, lower)


def _check_github_error(response: httpx.Response, owner: str, repo: str) -> None:
    if response.status_code < 400:
        return

    status = response.status_code
    remaining = response.headers.get("X-RateLimit-Remaining", "")

    if status == 404:
        raise GitHubServiceError(
            404,
            f"Repository '{owner}/{repo}' was not found or is private.",
        )

    if status == 429 or (status == 403 and remaining == "0"):
        has_token = bool(os.getenv("GITHUB_TOKEN", "").strip())
        hint = (
            "Please wait a moment and try again."
            if has_token
            else "Add an optional GITHUB_TOKEN in backend/.env to increase the rate limit from 60 to 5,000 requests/hour."
        )
        raise GitHubServiceError(
            429,
            f"GitHub API rate limit exceeded. {hint}",
        )

    if status == 403:
        raise GitHubServiceError(
            403,
            f"Access to '{owner}/{repo}' was forbidden by GitHub (status 403).",
        )

    raise GitHubServiceError(
        502,
        f"GitHub API returned an unexpected error (status {status}).",
    )


async def _fetch_raw_file(
    client: httpx.AsyncClient,
    owner: str,
    repo: str,
    branch: str,
    path: str,
) -> Optional[str]:
    url = f"{GITHUB_RAW_BASE}/{owner}/{repo}/{branch}/{path}"
    try:
        resp = await client.get(url, follow_redirects=True)
        if resp.status_code != 200:
            return None
        text = resp.text.replace("\r\n", "\n")
        if len(text) > MAX_FILE_CHARS:
            text = text[:MAX_FILE_CHARS] + "\n... [truncated]"
        return text
    except httpx.HTTPError:
        return None


async def fetch_repository(repo_url: str) -> RepoData:
    """Fetch repository metadata, filtered file tree, README, and up to 2 manifest files."""
    owner, repo = parse_github_url(repo_url)
    headers = _build_headers()

    timeout = httpx.Timeout(20.0, connect=10.0)
    async with httpx.AsyncClient(headers=headers, timeout=timeout) as client:
        # 1. Fetch repository metadata
        try:
            meta_resp = await client.get(f"{GITHUB_API_BASE}/repos/{owner}/{repo}")
        except httpx.TimeoutException:
            raise GitHubServiceError(504, "Timed out while contacting GitHub API.")
        except httpx.HTTPError as exc:
            raise GitHubServiceError(502, f"Failed to contact GitHub API: {exc}")

        _check_github_error(meta_resp, owner, repo)
        meta = meta_resp.json()

        default_branch: str = meta.get("default_branch") or "main"
        full_name: str = meta.get("full_name") or f"{owner}/{repo}"
        html_url: str = meta.get("html_url") or f"https://github.com/{full_name}"
        description: str = meta.get("description") or ""
        stars: int = int(meta.get("stargazers_count") or 0)
        language: str = meta.get("language") or "Unknown"
        topics: list[str] = list(meta.get("topics") or [])

        # 2. Fetch recursive git tree
        try:
            tree_resp = await client.get(
                f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/trees/{default_branch}",
                params={"recursive": "1"},
            )
        except httpx.TimeoutException:
            raise GitHubServiceError(504, "Timed out while fetching repository file tree.")
        except httpx.HTTPError as exc:
            raise GitHubServiceError(502, f"Failed to fetch repository file tree: {exc}")

        _check_github_error(tree_resp, owner, repo)
        tree_json = tree_resp.json()
        raw_tree = tree_json.get("tree") or []
        api_truncated = bool(tree_json.get("truncated"))

        # Filter to relevant blob (file) paths
        all_files: list[str] = []
        root_files_lower: dict[str, str] = {}
        for entry in raw_tree:
            if entry.get("type") != "blob":
                continue
            path = entry.get("path")
            if not path or _is_excluded_path(path):
                continue
            all_files.append(path)
            if "/" not in path:
                root_files_lower[path.lower()] = path

        total_files_found = len(all_files)
        sorted_files = sorted(all_files, key=_path_priority)
        capped_files = sorted_files[:MAX_TREE_PATHS]
        tree_truncated = api_truncated or total_files_found > MAX_TREE_PATHS

        # 3. Pick README + up to 2 key manifests at repo root
        files_to_fetch: list[str] = []
        for readme_name in ("readme.md", "readme.rst", "readme.txt", "readme"):
            if readme_name in root_files_lower:
                files_to_fetch.append(root_files_lower[readme_name])
                break

        manifests_added = 0
        for candidate in MANIFEST_CANDIDATES:
            actual = root_files_lower.get(candidate.lower())
            if actual and actual not in files_to_fetch:
                files_to_fetch.append(actual)
                manifests_added += 1
                if manifests_added >= MAX_MANIFEST_FILES:
                    break

        # Fetch selected key file contents
        key_files_content: dict[str, str] = {}
        raw_headers = {"User-Agent": "WISE/1.0"}
        token = os.getenv("GITHUB_TOKEN", "").strip()
        if token:
            raw_headers["Authorization"] = f"Bearer {token}"

        async with httpx.AsyncClient(headers=raw_headers, timeout=timeout) as raw_client:
            for path in files_to_fetch:
                content = await _fetch_raw_file(raw_client, owner, meta.get("name") or repo, default_branch, path)
                if content:
                    key_files_content[path] = content

        return RepoData(
            owner=owner,
            name=meta.get("name") or repo,
            full_name=full_name,
            url=html_url,
            description=description,
            stars=stars,
            language=language,
            default_branch=default_branch,
            topics=topics,
            file_tree=capped_files,
            total_files_found=total_files_found,
            tree_truncated=tree_truncated,
            key_files_content=key_files_content,
        )
