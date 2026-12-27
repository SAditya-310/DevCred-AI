import { useState } from 'react'
import './App.css'

const API_URL = 'http://localhost:5000/api/assessments'
const MAX_FILE_SIZE = 5 * 1024 * 1024
const STATUS_POLL_LIMIT = 150

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function formatDuration(milliseconds) {
  if (milliseconds < 1000) return `${milliseconds} ms`
  return `${(milliseconds / 1000).toFixed(1)} s`
}

function App() {
  const [username, setUsername] = useState('')
  const [resume, setResume] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [acceptedInMs, setAcceptedInMs] = useState(null)
  const [progress, setProgress] = useState(null)

  function handleFileChange(event) {
    const file = event.target.files?.[0] ?? null
    setError('')

    if (!file) {
      setResume(null)
      return
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setResume(null)
      event.target.value = ''
      setError('Please choose a PDF file.')
      return
    }

    if (file.size > MAX_FILE_SIZE) {
      setResume(null)
      event.target.value = ''
      setError('The PDF must be 5 MB or smaller.')
      return
    }

    setResume(file)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setResult(null)
    setAcceptedInMs(null)
    setProgress(null)

    const cleanUsername = username.trim().replace(/^@/, '')
    if (!cleanUsername || !resume) {
      setError('Enter your GitHub username and choose a PDF resume.')
      return
    }

    const formData = new FormData()
    formData.append('username', cleanUsername)
    formData.append('resume', resume)
    setLoading(true)

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        body: formData,
      })
      const accepted = await response.json().catch(() => null)

      if (!response.ok || !accepted?.success) {
        throw new Error(
          accepted?.message || `Assessment failed (${response.status}).`,
        )
      }

      if (response.status !== 202 || !accepted.assessment?.id || !accepted.accessToken) {
        throw new Error('Backend returned an invalid assessment job.')
      }
      setAcceptedInMs(accepted.acceptedInMs)
      setProgress({
        status: accepted.status,
        currentStage: 'Queued',
        phaseTimings: [],
        totalElapsedMs: accepted.acceptedInMs,
      })

      for (let attempt = 0; attempt < STATUS_POLL_LIMIT; attempt += 1) {
        await wait(2000)

        const statusResponse = await fetch(
          `${API_URL}/${accepted.assessment.id}`,
          {
            headers: {
              'x-assessment-token': accepted.accessToken,
            },
          },
        )
        const statusData = await statusResponse.json().catch(() => null)

        if (!statusResponse.ok || !statusData?.success) {
          throw new Error(
            statusData?.message ||
              `Could not check assessment (${statusResponse.status}).`,
          )
        }
        setProgress(statusData)

        if (statusData.status === 'failed') {
          throw new Error(statusData.message || 'Assessment failed.')
        }

        if (statusData.status === 'completed') {
          setResult(statusData)
          return
        }
      }

      throw new Error(
        'This assessment is taking longer than expected. Please try again later.',
      )
    } catch (requestError) {
      setError(
        requestError instanceof TypeError
          ? 'Could not connect to the backend. Start it on port 5000 and try again.'
          : requestError.message || 'Assessment failed. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="app">
      <header className="header">
        <a className="brand" href="/">DevCred</a>
        <span>Resume + GitHub skill check</span>
      </header>

      <section className="intro">
        <p className="eyebrow">EVIDENCE-BASED PROFILE</p>
        <h1>Show what you can do.</h1>
        <p>
          Compare your resume skills with your real public GitHub repositories.
        </p>
      </section>

      <section className="content">
        <form className="form-card" onSubmit={handleSubmit}>
          <h2>Start your assessment</h2>
          <p className="form-description">
            Enter your GitHub username and upload your resume.
          </p>

          <label htmlFor="username">GitHub username</label>
          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            placeholder="your-username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            disabled={loading}
            required
          />

          <label htmlFor="resume">Resume (PDF, max 5 MB)</label>
          <input
            id="resume"
            name="resume"
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            disabled={loading}
            required
          />
          {resume && <p className="file-name">Selected: {resume.name}</p>}

          {error && <p className="error" role="alert">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? 'Checking your profile...' : 'Analyze my profile'}
          </button>
          <p className="hint">
            We use the GitHub account you entered and its public repositories.
          </p>
        </form>

        <aside className="info-card">
          <h2>What gets checked?</h2>
          <ul>
            <li>Skills extracted from your resume</li>
            <li>Your GitHub profile and up to 1,000 public repositories</li>
            <li>Repository languages, commits, and README content</li>
          </ul>
          <p>
            Results are evidence-based and may not represent every skill or
            contribution.
          </p>
        </aside>
      </section>

      {loading && (
        <section className="loading" role="status" aria-live="polite">
          <div className="progress-header">
            <strong>{progress?.currentStage || 'Submitting assessment'}</strong>
            <span>
              Total {formatDuration(progress?.totalElapsedMs ?? acceptedInMs ?? 0)}
            </span>
          </div>
          {progress?.currentStage && (
            <p className="active-timer">
              Current step: approximately{' '}
              {formatDuration(progress.currentStageElapsedMs ?? 0)}
              {acceptedInMs !== null && ` · Accepted in ${acceptedInMs} ms`}
            </p>
          )}
          {progress?.phaseTimings?.length > 0 && (
            <ul className="timing-list">
              {progress.phaseTimings.map((item) => (
                <li key={item.phase}>
                  <span>{item.phase}</span>
                  <strong>
                    {item.status === 'failed' ? 'Failed · ' : ''}
                    {formatDuration(item.durationMs)}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {result && <AssessmentResult result={result} />}

      <footer>DevCred · Skills backed by evidence</footer>
    </main>
  )
}

function AssessmentResult({ result }) {
  const developer = result.developer ?? {}
  const assessment = result.assessment ?? {}
  const claims = Array.isArray(assessment.claims) ? assessment.claims : []

  return (
    <section className="results" aria-live="polite">
      <div className="results-header">
        <div>
          <p className="eyebrow">ASSESSMENT COMPLETE</p>
          <h2>Your results</h2>
          <p className="scan-count">
            Scanned {result.repositoriesScanned ?? 0} repositories; deeply
            analyzed {result.repositoriesDetailed ?? 0}.
          </p>
        </div>
        {Number.isFinite(assessment.overallScore) && (
          <p className="score">
            {assessment.overallScore}<span>/100</span>
          </p>
        )}
      </div>

      <div className="profile">
        <div>
          <strong>{developer.name || developer.username}</strong>
          <p>@{developer.username}</p>
        </div>
        {developer.githubUrl && (
          <a href={developer.githubUrl} target="_blank" rel="noreferrer">
            View GitHub profile
          </a>
        )}
      </div>

      {assessment.summary && <p className="summary">{assessment.summary}</p>}

      {Array.isArray(assessment.phaseTimings) &&
        assessment.phaseTimings.length > 0 && (
          <details className="timing-breakdown">
            <summary>
              Processing time breakdown
              {Number.isFinite(assessment.processingTime) &&
                ` · total ${formatDuration(assessment.processingTime)}`}
            </summary>
            <ul className="timing-list">
              {assessment.phaseTimings.map((item) => (
                <li key={item.phase}>
                  <span>{item.phase}</span>
                  <strong>
                    {item.status === 'failed' ? 'Failed · ' : ''}
                    {formatDuration(item.durationMs)}
                  </strong>
                </li>
              ))}
            </ul>
          </details>
        )}

      <h3>Skill evidence</h3>
      {claims.length ? (
        <div className="claims">
          {claims.map((claim, index) => {
            const evidence = Array.isArray(claim.evidence) ? claim.evidence : []

            return (
              <article className="claim" key={`${claim.skill}-${index}`}>
                <div className="claim-header">
                  <h4>{claim.skill}</h4>
                  <span className="status">
                    {(claim.verificationStatus || 'unverified')
                      .replaceAll('_', ' ')}
                    {Number.isFinite(claim.confidence) &&
                      ` · ${claim.confidence}%`}
                  </span>
                </div>
                {claim.explanation && <p>{claim.explanation}</p>}
                {evidence.length ? (
                  <ul className="evidence">
                    {evidence.map((item, evidenceIndex) => (
                      <li key={`${item.repository}-${evidenceIndex}`}>
                        <strong>{item.repository}</strong>
                        {item.relevance && <span> — {item.relevance}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="no-evidence">
                    No matching public repository evidence found.
                  </p>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <p className="no-evidence">No skill results were returned.</p>
      )}
    </section>
  )
}

export default App
