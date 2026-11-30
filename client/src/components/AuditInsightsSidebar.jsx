import Icon from './icons'

const SECTIONS = [
  ['outcomes', 'Outcomes', 'layers'],
  ['strengths', 'Strengths', 'check'],
  ['weaknesses', 'Weaknesses', 'alertCircle'],
  ['missed_opportunities', 'Missed Opportunities', 'arrowRight'],
  ['topics', 'Topics', 'grid'],
]

const METADATA_FIELDS = [
  ['agent_name', 'Agent'],
  ['customer_name', 'Customer Name'],
  ['customer_phone', 'Customer Phone'],
]

/** Left-column reference panel for a completed audit — mirrors the reviewed Voxjar layout. */
export default function AuditInsightsSidebar({ result }) {
  const hasMetadata = METADATA_FIELDS.some(([key]) => result[key])
  const hasAnySection = hasMetadata || SECTIONS.some(([key]) => result[key]?.length)
  if (!hasAnySection) return null

  return (
    <aside style={{ width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {SECTIONS.map(([key, title, icon]) => {
        const items = result[key]
        if (!items?.length) return null
        return (
          <details key={key} className="panel" open style={{ padding: 12 }}>
            <summary style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
              <Icon name={icon} size={15} style={{ color: 'var(--cyan)' }} />
              {items.length} {title}
            </summary>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
              {items.map((item, i) => <li key={i} style={{ fontSize: 13, marginBottom: 4 }}>{item}</li>)}
            </ul>
          </details>
        )
      })}

      {hasMetadata && (
        <details className="panel" open style={{ padding: 12 }}>
          <summary style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
            <Icon name="folder" size={15} style={{ color: 'var(--cyan)' }} />
            Metadata
          </summary>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
            {METADATA_FIELDS.map(([key, label]) => (
              <div key={key}>
                <div className="label" style={{ fontSize: 11 }}>{label}</div>
                <div style={{ fontSize: 13 }}>{result[key] || 'n/a'}</div>
              </div>
            ))}
          </div>
        </details>
      )}
    </aside>
  )
}
