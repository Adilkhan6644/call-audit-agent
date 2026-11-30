import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getAudit, runAudit, scoreAudit } from '../api/audits'
import StatusPipeline from '../components/StatusPipeline'
import StatusChip from '../components/StatusChip'
import AuditResultPanel from '../components/AuditResultPanel'
import TranscriptView from '../components/TranscriptView'
import AuditInsightsSidebar from '../components/AuditInsightsSidebar'
import { downloadFile } from '../api/client'

export default function AuditDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [job, setJob] = useState(null)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('result')

  useEffect(() => {
    getAudit(id).then(setJob).catch((err) => setError(err.message))
  }, [id])

  // "Transcribed" is a resting state only if nobody continued to scoring yet
  // (e.g. the run page was closed mid-flow) — pick it back up automatically.
  useEffect(() => {
    if (job?.status === 'transcribed') {
      scoreAudit(job._id).then(setJob).catch((err) => setError(err.message))
    }
  }, [job?._id, job?.status])

  async function handleRerun() {
    try {
      const rerun = await runAudit(job.categoryId, job.recordingId)
      navigate(`/audits/${rerun._id}`)
    } catch (err) {
      setError(err.message)
    }
  }

  if (error) return <div className="error-state">{error}</div>
  if (!job) return <div className="loading-state">LOADING AUDIT…</div>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div className="label">AUDIT RESULT</div>
        <StatusChip status={job.status} />
      </div>

      {(job.status === 'pending' || job.status === 'processing' || job.status === 'transcribed') && (
        <div className="panel" style={{ marginBottom: job.status === 'transcribed' ? 16 : 0 }}>
          <StatusPipeline status={job.status === 'transcribed' ? 'processing' : job.status} hasTranscript={!!job.transcript} />
        </div>
      )}

      {job.status === 'transcribed' && job.transcript && (
        <div className="panel">
          <div className="label" style={{ marginBottom: 8 }}>TRANSCRIPT</div>
          <TranscriptView recordingId={job.recordingId} transcript={job.transcript} />
        </div>
      )}

      {job.status === 'completed' && job.result && (
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
          <AuditInsightsSidebar result={job.result} />

          <div className="panel" style={{ flex: 1, minWidth: 0 }}>
            {job.transcript && (
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <button className={tab === 'result' ? '' : 'ghost-button'} onClick={() => setTab('result')}>Summary</button>
                <button className={tab === 'transcript' ? '' : 'ghost-button'} onClick={() => setTab('transcript')}>Transcript</button>
              </div>
            )}

            {tab === 'transcript' && job.transcript ? (
              <TranscriptView recordingId={job.recordingId} transcript={job.transcript} />
            ) : (
              <>
                <AuditResultPanel result={job.result} showInsights={false} />
                <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                  <button className="ghost-button" onClick={() => downloadFile(`/audits/export.csv`, `audit-${job._id}.csv`)}>Export CSV</button>
                  <button className="ghost-button" onClick={() => downloadFile(`/audits/export.pdf`, `audit-${job._id}.pdf`)}>Export PDF</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {job.status === 'failed' && (
        <div className="error-state" style={{ marginBottom: 16 }}>
          {job.errorMessage}
        </div>
      )}
      {job.status === 'failed' && (
        <button onClick={handleRerun}>Run Again</button>
      )}
    </div>
  )
}
