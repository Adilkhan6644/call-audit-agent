import { useEffect, useRef, useState } from 'react'
import { getRecordingAudioBlob } from '../api/recordings'
import Icon from './icons'
import AudioFrequencyBars from './AudioFrequencyBars'

function formatTime(seconds) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** transcript is ai-service's TranscriptResult: { text, language, duration_seconds, segments }. */
export default function TranscriptView({ recordingId, transcript }) {
  const audioRef = useRef(null)
  const [audioUrl, setAudioUrl] = useState(null)
  const [audioError, setAudioError] = useState(null)

  useEffect(() => {
    let url
    let cancelled = false
    getRecordingAudioBlob(recordingId)
      .then((blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setAudioUrl(url)
      })
      .catch((err) => !cancelled && setAudioError(err.message))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [recordingId])

  function seekTo(seconds) {
    if (audioRef.current) {
      audioRef.current.currentTime = seconds
      audioRef.current.play()
    }
  }

  return (
    <div>
      {audioError && <div className="error-state" style={{ marginBottom: 12 }}>{audioError}</div>}
      {audioUrl && (
        <div className="panel" style={{ marginBottom: 16, padding: 12 }}>
          <AudioFrequencyBars audioRef={audioRef} />
          <audio ref={audioRef} controls src={audioUrl} style={{ width: '100%', marginTop: 8 }} />
        </div>
      )}

      {transcript.segments?.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {transcript.segments.map((seg, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <button
                type="button"
                onClick={() => seekTo(seg.start)}
                disabled={!audioUrl}
                title="Play from here"
                className="icon-button"
                style={{ width: 28, height: 28, flexShrink: 0, borderRadius: '50%' }}
              >
                <Icon name="play" size={12} />
              </button>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', marginBottom: 4 }}>
                  {seg.speaker && <span style={{ fontWeight: 600, fontSize: 13 }}>{seg.speaker}</span>}
                  <span style={{ color: 'var(--text-dim)', fontSize: 11 }}>
                    {formatTime(seg.start)} - {formatTime(seg.end)}
                  </span>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: '8px 12px', display: 'inline-block' }}>
                  {seg.text}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p style={{ whiteSpace: 'pre-wrap' }}>{transcript.text}</p>
      )}
    </div>
  )
}
