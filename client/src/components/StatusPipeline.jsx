import Icon from './icons'

/**
 * The backend now genuinely has two sequential stages (POST /audits
 * transcribes, POST /audits/:id/score scores), so this reads the job's real
 * status instead of guessing from elapsed time. `hasTranscript` disambiguates
 * the two "processing" moments — transcribing (no transcript yet) vs scoring
 * (transcript already saved, score pending).
 */
const STAGES = ['Queued', 'Transcribing', 'Scoring', 'Complete']

export default function StatusPipeline({ status, hasTranscript = false }) {
  const failed = status === 'failed'
  const processingStageIndex = status === 'processing' ? (hasTranscript ? 2 : 1) : null

  function stageState(index) {
    if (failed) return index <= 1 ? 'failed' : ''
    if (status === 'completed') return 'done'
    if (status === 'pending') return index === 0 ? 'active' : ''
    if (status === 'transcribed') return index <= 1 ? 'done' : ''
    if (status === 'processing') {
      if (index < processingStageIndex) return 'done'
      if (index === processingStageIndex) return 'active'
      return ''
    }
    return ''
  }

  // The connector between stage i-1 and stage i reads as "done" once flow
  // has passed through it, or carries the traveling spark while flow is
  // actively crossing into stage i.
  function connectorState(i) {
    const prev = stageState(i - 1)
    if (failed) return prev === 'failed' ? 'failed' : ''
    if (prev === 'done') return 'done'
    if (stageState(i) === 'active') return 'active'
    return ''
  }

  return (
    <div className="status-pipeline">
      {STAGES.map((label, i) => (
        <div key={label} style={{ display: 'contents' }}>
          {i > 0 && (
            <div className={`pipeline-connector ${connectorState(i)}`}>
              {connectorState(i) === 'active' && <span className="pipeline-connector-spark" />}
            </div>
          )}
          <div className={`stage ${stageState(i)}`}>
            {stageState(i) === 'done' && <Icon name="check" size={12} />}
            {label}
          </div>
        </div>
      ))}
    </div>
  )
}
