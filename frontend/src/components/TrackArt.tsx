import { useEffect, useRef, type CSSProperties } from 'react'
import { GRID_COLORS } from '../data/season2026'

/** Схема трассы: серая лента, две «бегущие» полосы и (опционально) 22 болида.
    playing=false ставит на паузу и CSS, и SMIL-анимацию болидов. */
export function TrackArt({ d, cars = true, playing = true, className, style, preserve = 'xMaxYMid meet', road = '#26272B' }: {
  d: string; cars?: boolean; playing?: boolean; className?: string; style?: CSSProperties; preserve?: string; road?: string
}) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    try { if (playing) el.unpauseAnimations(); else el.pauseAnimations() } catch { /* старые браузеры */ }
  }, [playing])
  const ps = { animationPlayState: playing ? 'running' : 'paused' }
  return (
    <svg ref={ref} className={className} viewBox="0 0 1000 600" preserveAspectRatio={preserve} style={style} aria-hidden="true">
      <path d={d} fill="none" stroke={road} strokeWidth="22" strokeLinejoin="round" />
      {cars && <path d={d} fill="none" stroke="#3A3B40" strokeWidth="1" strokeDasharray="2 10" />}
      <path className="tr" pathLength={1000} d={d} fill="none" stroke="#E10600" strokeWidth="4" strokeLinecap="round" strokeDasharray="70 930" style={ps} />
      <path className="tr2" pathLength={1000} d={d} fill="none" stroke="#F2F2F0" strokeWidth="3" strokeLinecap="round" strokeDasharray="40 960" opacity=".8" style={ps} />
      {cars && (
        <g>
          {GRID_COLORS.map((c, i) => (
            <circle key={i} r="6" fill={c} stroke="#0D0E10" strokeWidth="2.5">
              <animateMotion dur={(9 + i * 0.025).toFixed(3) + 's'} begin={(-i * 0.17).toFixed(2) + 's'} repeatCount="indefinite" calcMode="paced" path={d} />
            </circle>
          ))}
        </g>
      )}
    </svg>
  )
}
