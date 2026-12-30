# DevCred

DevCred compares skills claimed in a resume with evidence from a developer’s public GitHub repositories. Upload a PDF resume and enter a GitHub username to receive an AI-assisted assessment with per-skill evidence, confidence, and a summary.

## Features

- PDF resume upload with a 5 MB file size limit
- Resume text extraction and structured skill extraction with Gemini
- GitHub profile and public repository analysis
- Repository language, recent commit, description, and README evidence
- AI-assisted skill verification with evidence-linked repository results
- Background assessment processing with status polling and phase timings
- Assessment creation rate limit of 5 requests per 15 minutes per client IP

## Screenshots

### Dashboard

![DevCred dashboard](./docs/images/Dashboard.png)

### Assessment results

![DevCred assessment results](./docs/images/Results.png)

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Resume parsing | pdf-parse |
| AI | Google Gemini API |
| GitHub data | GitHub REST API |
| Rate limiting | express-rate-limit |

## Project Structure

```text
backend/
  src/controllers/   Request handling and assessment orchestration
  src/models/        Mongoose models for users, profiles, and assessments
  src/routes/        Express API routes
  src/services/      PDF, GitHub, evidence, and Gemini logic
  test/              Backend tests and assessment fixture
frontend/
  src/               React app and styles
docs/images/         README screenshots
```

## Getting Started

### Prerequisites

- Node.js 18 or newer
- MongoDB connection (local or hosted)
- Google Gemini API key
- GitHub personal access token (recommended for GitHub API quota)

### 1. Configure the backend

```powershell
cd C:\Projects\DevCred-AI\backend
New-Item -ItemType File -Force .env
```

Add these values to `backend/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/devcred
GEMINI_API_KEY=your-gemini-api-key
GITHUB_TOKEN=your-github-token
```

Keep API keys out of source control.

### 2. Install dependencies

```powershell
cd C:\Projects\DevCred-AI\backend
npm install

cd ..\frontend
npm install
```

### 3. Start the backend

```powershell
cd C:\Projects\DevCred-AI\backend
npm run dev
```

The API listens on `http://localhost:5000` by default. Check it with `GET /api/health`.

### 4. Start the frontend

In another terminal:

```powershell
cd C:\Projects\DevCred-AI\frontend
npm run dev
```

Open `http://localhost:5173`. The current frontend uses `http://localhost:5000/api/assessments` as its API URL.

## API Routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Check backend health |
| `POST` | `/api/assessments` | Start an assessment; multipart fields: `username` and PDF `resume` |
| `GET` | `/api/assessments/:id` | Read status/results; requires `x-assessment-token` header |
| `GET` | `/api/github/analyze/:username` | Analyze a GitHub profile and up to 20 repositories |
| `POST` | `/api/resume/parse` | Parse a PDF resume; multipart field: `resume` |

Assessment creation responds with `202 Accepted`, an assessment ID, and an access token. Poll the status route using that ID and token. The token grants access to that assessment only; user login/authentication is not implemented.

## Assessment Flow

1. The backend extracts text from the uploaded PDF and fetches the GitHub profile.
2. Gemini extracts resume skills while the backend lists public repositories.
3. The backend analyzes repository languages, commits, and README content, then matches that data to claimed skills.
4. Gemini evaluates each claim using the supplied evidence.
5. The backend stores the assessment and exposes progress and results through the status route.

The score is an evidence-based estimate. Public repository data does not prove individual authorship or complete proficiency.

## Testing

```powershell
cd C:\Projects\DevCred-AI\backend
npm test
```

## Frontend Build

```powershell
cd C:\Projects\DevCred-AI\frontend
npm run build
```
