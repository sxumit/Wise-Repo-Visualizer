# <img src="frontend/public/wise-logo2.png" alt="WISE logo" width="36" align="center" /> WISE

**Visual repository intelligence for developers.**

WISE takes any public GitHub repository URL and turns it into an interactive collapsible mind map, a layered system architecture diagram, and a structured technical summary. It runs completely read-only with no authentication, database, or setup friction—helping developers, reviewers, and students understand unfamiliar codebases in seconds.

---

## Features

- **Interactive Collapsible Mind Maps** — Markmap-powered branching diagrams organized conceptually by architecture layers, core modules, and key files with zoom, pan, expand/collapse controls, and SVG export.
- **Layered System Architecture Diagrams** — Mermaid.js diagrams grouping components into logical subgraphs (e.g., frontend, backend, core logic, external APIs) with zoom controls, raw code viewer, one-click copy, and SVG export.
- **Codebase Summaries & Tech Stack Detection** — Grounded project overview, detected technology tags, and curated entry-point cards linked directly to GitHub source files.
- **Editorial UI with Dark Diagram Canvases** — Clean, distraction-free reading layout paired with high-contrast matte-dark canvases for interactive diagrams.
- **Instant SVG Export** — Download both the Mind Map and Architecture Diagram as standalone vector SVGs.

---

## Tech Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, Lucide React
- **Visualization:** Markmap (`markmap-lib`, `markmap-view`), Mermaid.js
- **Backend:** Python 3.11+, FastAPI, Uvicorn, HTTPX, Pydantic, `python-dotenv`
- **AI & Data:** `google-genai` (Gemini API with structured Pydantic outputs), GitHub REST API

---

## Architecture Overview

1. **GitHub URL Parsing & Git Trees API** — Normalizes any valid GitHub repository URL and fetches metadata plus the full recursive file tree via the GitHub REST API.
2. **Noise Filtering** — Excludes build artifacts, `node_modules/`, `.git/`, lockfiles, and binary/media assets, prioritizing root manifests and core source directories (capped at the top 300 paths). Fetches `README` and up to 2 key manifest files (truncated to 4,000 chars each).
3. **Structured Gemini Analysis** — Sends the curated repository snapshot to Gemini using Pydantic structured outputs to generate the overview, tech stack, key modules, Markmap Markdown, and Mermaid architecture diagram.
4. **Interactive Frontend Rendering** — Displays the results in a responsive tabbed workspace with pan/zoom Markmap SVG rendering, Mermaid rendering with graceful parser fallback, and direct GitHub links.

---

## Project Structure

```text
wise-repo-visualizer/
├── backend/
│   ├── main.py              # FastAPI app, CORS, /api/health & /api/analyze endpoints
│   ├── github_service.py    # URL parser, GitHub API fetcher, tree noise filter
│   ├── ai_service.py        # Gemini API structured-output analysis & sanitizers
│   ├── requirements.txt     # Python dependencies
│   └── .env.example         # Environment variable placeholders
├── frontend/
│   ├── public/              # Static assets & WISE logo
│   ├── src/
│   │   ├── components/
│   │   │   ├── MindMapView.tsx    # Interactive Markmap renderer + controls
│   │   │   ├── FlowchartView.tsx  # Mermaid architecture diagram + fallback
│   │   │   └── SummaryView.tsx    # Overview, tech stack & key modules
│   │   ├── App.tsx          # Main layout, URL analyzer, loading stages & tabs
│   │   ├── types.ts         # Shared TypeScript interfaces
│   │   └── index.css        # Tailwind & diagram theme styles
│   ├── index.html
│   ├── package.json
│   └── .env.example
├── .gitignore
└── README.md
```

---

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/sxumit/Wise-Repo-Visualizer.git
cd Wise-Repo-Visualizer
```

### 2. Configure Backend Environment

Copy `backend/.env.example` to `backend/.env` and add your keys:

```bash
cp backend/.env.example backend/.env
```

```env
GEMINI_API_KEY=your_gemini_api_key
GITHUB_TOKEN=optional_github_personal_access_token
```

*(Note: `GITHUB_TOKEN` is optional and only used to raise GitHub's unauthenticated API rate limit from 60 to 5,000 requests/hour.)*

### 3. Install & Start the Backend (Port `8000`)

```bash
cd backend
python -m venv .venv
# Windows (PowerShell)
.\.venv\Scripts\Activate.ps1
# macOS / Linux
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 4. Install & Start the Frontend (Port `5173`)

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser and paste any public GitHub URL or click one of the example chips.

---

## Privacy & Limitations

- Supports **public GitHub repositories only** (private repositories are not accessible).
- Operates strictly **read-only** with **no user accounts, no database, and no stored source code**.
- Very large monorepos are filtered and capped at the top 300 prioritized paths so analysis remains fast and accurate.
