# cd backend
# .\.venv\Scripts\uvicorn.exe main:app --reload --port 8000

from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Always load backend/.env regardless of the working directory
load_dotenv(dotenv_path=BACKEND_DIR / ".env")

from ai_service import AIServiceError, RepoAnalysis, analyze_repository  # noqa: E402
from github_service import GitHubServiceError, fetch_repository  # noqa: E402

app = FastAPI(
    title="WISE API",
    description="Analyze public GitHub repositories and generate summaries, mind maps, and system architecture diagrams.",
    version="1.0.0",
)

default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
extra_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(default_origins + extra_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    repo_url: str = Field(..., min_length=1, description="Public GitHub repository URL")


class RepoMetadataResponse(BaseModel):
    owner: str
    name: str
    full_name: str
    url: str
    description: str
    stars: int
    language: str
    default_branch: str
    total_files: int
    analyzed_files: int
    tree_truncated: bool


class AnalyzeResponse(BaseModel):
    repo: RepoMetadataResponse
    analysis: RepoAnalysis


@app.get("/api/health")
async def health_check() -> dict[str, object]:
    return {
        "status": "ok",
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "github_token_configured": bool(os.getenv("GITHUB_TOKEN", "").strip()),
    }


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze_repo(payload: AnalyzeRequest) -> AnalyzeResponse:
    try:
        repo_data = await fetch_repository(payload.repo_url)
    except GitHubServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    try:
        analysis = await run_in_threadpool(analyze_repository, repo_data)
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    return AnalyzeResponse(
        repo=RepoMetadataResponse(
            owner=repo_data.owner,
            name=repo_data.name,
            full_name=repo_data.full_name,
            url=repo_data.url,
            description=repo_data.description,
            stars=repo_data.stars,
            language=repo_data.language,
            default_branch=repo_data.default_branch,
            total_files=repo_data.total_files_found,
            analyzed_files=len(repo_data.file_tree),
            tree_truncated=repo_data.tree_truncated,
        ),
        analysis=analysis,
    )
