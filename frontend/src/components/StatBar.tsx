import { useEffect, useState } from 'react'

interface Props {
  label: string
  value: number
  hint?: string
  tone?: 'default' | 'risk'
  delay?: number
}

export default function StatBar({ label, value, hint, tone = 'default', delay = 0 }: Props) {
  const [ready, setReady] = useState(false)
  const safe = Math.max(0, Math.min(100, Math.round(value)))

  useEffect(() => {
    setReady(false)
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
  }, [safe])

  const alert = tone === 'risk' && safe >= 50

  return (
    <div className="ov-stat">
      <div className="ov-stat-head">
        <span className="ov-stat-label" title={hint}>{label}</span>
        <span className={`ov-stat-value ${alert ? 'is-alert' : ''}`} title={hint}>{safe}</span>
      </div>
      <div
        className="ov-stat-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safe}
        aria-valuetext={`${safe} de 100. ${hint || ''}`}
        title={hint}
      >
        <span
          className={`ov-stat-fill ${alert ? 'is-alert' : ''}`}
          style={{
            transform: `scaleX(${ready ? safe / 100 : 0})`,
            transitionDelay: `${ready ? delay : 0}ms`,
          }}
        />
        <span className="ov-stat-ticks" aria-hidden="true" />
      </div>
    </div>
  )
}
