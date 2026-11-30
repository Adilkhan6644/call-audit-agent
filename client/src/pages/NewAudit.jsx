import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { listCategories } from '../api/categories'
import { listRecordings } from '../api/recordings'
import { runAudit, scoreAudit } from '../api/audits'
import StatusPipeline from '../components/StatusPipeline'
import AuditResultPanel from '../components/AuditResultPanel'
import TranscriptView from '../components/TranscriptView'
import AuditInsightsSidebar from '../components/AuditInsightsSidebar'

export default function NewAudit() {
  const [params] = useSearchParams()
  const [categories, setCategories] = useState([])
  const [recordings, setRecordings] = useState([])
  const [categoryId, setCategoryId] = useState('')
  const [recordingId, setRecordingId] = useState(params.get('recordingId') || '')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('result')

  useEffect(() => {
    listCategories().then(setCategories).catch(() => {})
    listRecordings().then(setRecordings).catch(() => {})
  }, [])

  async function handleRun(e) {
    e.preventDefault()
    setError(null)
    setResult(null)
    setTab('transcript')
    setRunning(true)
    try {
      // Stage 1: transcribe. Shows the transcript as soon as it's ready.
      const transcribedJob = await runAudit(categoryId, recordingId)
      setResult(transcribedJob)

      // Stage 2: score, automatically, right after — no extra click needed.
      // Stays on the Transcript tab the user is already looking at; they
      // switch to Summary themselves once the score is ready.
      if (transcribedJob.status === 'transcribed') {
        const scoredJob = await scoreAudit(transcribedJob._id)
        setResult(scoredJob)
      }
    } catch (err) {
      setError(err)
    } finally {
      setRunning(false)
    }
  }

  const displayStatus = result?.status || (running ? 'pending' : null)
  const hasTranscript = !!result?.transcript

  return (
    <div>
      <div className="label" style={{ marginBottom: 12 }}>RUN AUDIT SCAN</div>

      <form onSubmit={handleRun} className="panel" style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
        <select value={recordingId} onChange={(e) => setRecordingId(e.target.value)} required style={{ flex: 1 }}>
          <option value="">Select recording…</option>
          {recordings.map((r) => (
            <option key={r._id} value={r._id}>{r.originalFilename}</option>
          ))}
        </select>
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required style={{ flex: 1 }}>
          <option value="">Select category…</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>
        <button type="submit" disabled={running || !recordingId || !categoryId}>
          {running ? 'Running…' : 'Run Audit'}
        </button>
      </form>

      {error && (
        <div className="error-state" style={{ marginBottom: 16 }}>
          {error.message}
          {error.retryAfterSeconds && ` (retry in ${error.retryAfterSeconds}s — ${error.suggestion})`}
        </div>
      )}

      {displayStatus && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <StatusPipeline status={displayStatus} hasTranscript={hasTranscript} />
        </div>
      )}

      {result?.status === 'completed' && result.result ? (
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
          <AuditInsightsSidebar result={result.result} />

          <div className="panel" style={{ flex: 1, minWidth: 0 }}>
            {hasTranscript && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <button className={tab === 'result' ? '' : 'ghost-button'} onClick={() => setTab('result')}>Summary</button>
                <button className={tab === 'transcript' ? '' : 'ghost-button'} onClick={() => setTab('transcript')}>Transcript</button>
              </div>
            )}

            {tab === 'transcript' && hasTranscript ? (
              <TranscriptView recordingId={result.recordingId} transcript={result.transcript} />
            ) : (
              <AuditResultPanel result={result.result} showInsights={false} />
            )}
          </div>
        </div>
      ) : (
        hasTranscript && (
          <div className="panel">
            <div className="label" style={{ marginBottom: 8 }}>TRANSCRIPT</div>
            <TranscriptView recordingId={result.recordingId} transcript={result.transcript} />
          </div>
        )
      )}

      {result?.status === 'failed' && (
        <div className="error-state">{result.errorMessage}</div>
      )}
    </div>
  )
}
