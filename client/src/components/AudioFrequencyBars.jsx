import { useEffect, useRef } from 'react'

const BAR_COUNT = 48

/**
 * Live frequency visualization driven by the Web Audio API's AnalyserNode —
 * native browser feature, no charting/waveform library needed. Connects to
 * the given <audio> element the first time it plays (audio graph hookups
 * need a user gesture in most browsers anyway).
 */
export default function AudioFrequencyBars({ audioRef }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const audioEl = audioRef.current
    const canvas = canvasRef.current
    if (!audioEl || !canvas) return undefined

    let analyser
    let rafId
    let connected = false

    function connect() {
      if (connected) return
      connected = true
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext
      const ctx = new AudioContextCtor()
      const source = ctx.createMediaElementSource(audioEl)
      analyser = ctx.createAnalyser()
      analyser.fftSize = 128
      source.connect(analyser)
      analyser.connect(ctx.destination)
      draw()
    }

    function draw() {
      const data = new Uint8Array(analyser.frequencyBinCount)
      const ctx2d = canvas.getContext('2d')
      const { width, height } = canvas

      function frame() {
        analyser.getByteFrequencyData(data)
        ctx2d.clearRect(0, 0, width, height)
        const barWidth = width / BAR_COUNT
        for (let i = 0; i < BAR_COUNT; i++) {
          const value = data[Math.floor((i / BAR_COUNT) * data.length)]
          const barHeight = Math.max(2, (value / 255) * height)
          ctx2d.fillStyle = 'rgba(47,191,223,0.85)'
          ctx2d.fillRect(i * barWidth, height - barHeight, barWidth - 2, barHeight)
        }
        rafId = requestAnimationFrame(frame)
      }
      frame()
    }

    audioEl.addEventListener('play', connect)
    return () => {
      audioEl.removeEventListener('play', connect)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [audioRef])

  return <canvas ref={canvasRef} width={600} height={48} style={{ width: '100%', height: 48, display: 'block' }} />
}
