import ScoreBadge from './ScoreBadge'
import FindingsList from './FindingsList'

const SENTIMENT_COLOR = { positive: 'var(--green)', neutral: 'var(--warn)', negative: 'var(--danger)' }

function SentimentBar({ sentiment }) {
  const color = SENTIMENT_COLOR[sentiment] || SENTIMENT_COLOR.neutral
  return (
    <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
      <span className="label">OVERALL SENTIMENT</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color, textTransform: 'capitalize' }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'inline-block' }} />
        {sentiment}
      </span>
    </div>
  )
}

function BulletList({ items }) {
  return (
    <ul style={{ margin: 0, paddingLeft: 18 }}>
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  )
}

function InsightCard({ title, items }) {
  if (!items?.length) return null
  return (
    <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
      <div className="label" style={{ marginBottom: 6 }}>{title}</div>
      <BulletList items={items} />
    </div>
  )
}

const INSIGHT_SECTIONS = [
  ['outcomes', 'OUTCOMES'],
  ['strengths', 'STRENGTHS'],
  ['weaknesses', 'WEAKNESSES'],
  ['missed_opportunities', 'MISSED OPPORTUNITIES'],
  ['topics', 'TOPICS'],
]

/**
 * Shared between NewAudit (just-finished result) and AuditDetail (viewing a
 * past one). `showInsights` is false on AuditDetail, which renders the same
 * outcomes/strengths/weaknesses/metadata in its own sidebar instead.
 */
export default function AuditResultPanel({ result, showInsights = true }) {
  const hasInsights = showInsights && INSIGHT_SECTIONS.some(([key]) => result[key]?.length)
  const hasMetadata = showInsights && (result.agent_name || result.customer_name || result.customer_phone)

  return (
    <>
      <ScoreBadge score={result.score} variant="gauge" />
      {result.sentiment && <SentimentBar sentiment={result.sentiment} />}
      <p>{result.summary}</p>

      {result.reason_for_call && (
        <div style={{ marginTop: 16 }}>
          <div className="label" style={{ marginBottom: 6 }}>REASON FOR THIS CALL</div>
          <p style={{ margin: 0 }}>{result.reason_for_call}</p>
        </div>
      )}

      {result.key_issues?.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div className="label" style={{ marginBottom: 6 }}>KEY ISSUES</div>
          <BulletList items={result.key_issues} />
        </div>
      )}

      {result.pain_points?.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div className="label" style={{ marginBottom: 6 }}>CUSTOMER PAIN POINTS</div>
          <BulletList items={result.pain_points} />
        </div>
      )}

      {result.resolution && (
        <div style={{ marginTop: 16 }}>
          <div className="label" style={{ marginBottom: 6 }}>CALL RESOLUTION</div>
          <p style={{ margin: 0 }}>{result.resolution}</p>
        </div>
      )}

      <div style={{ marginTop: 16 }}>
        <div className="label" style={{ marginBottom: 6 }}>FINDINGS</div>
        <FindingsList findings={result.findings} />
      </div>

      {hasMetadata && (
        <div style={{ marginTop: 16, display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--text-dim)' }}>
          {result.agent_name && <span>Agent: <strong style={{ color: 'inherit' }}>{result.agent_name}</strong></span>}
          {result.customer_name && <span>Customer: <strong style={{ color: 'inherit' }}>{result.customer_name}</strong></span>}
          {result.customer_phone && <span>Phone: <strong style={{ color: 'inherit' }}>{result.customer_phone}</strong></span>}
        </div>
      )}

      {hasInsights && (
        <div style={{ marginTop: 16 }}>
          <div className="label" style={{ marginBottom: 8 }}>AI INSIGHTS</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            {INSIGHT_SECTIONS.map(([key, title]) => (
              <InsightCard key={key} title={title} items={result[key]} />
            ))}
          </div>
        </div>
      )}
    </>
  )
}
