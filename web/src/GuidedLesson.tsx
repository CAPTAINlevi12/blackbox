import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import { modules, route, type Module, type Progress } from './lesson'
import ExperimentArt from './ExperimentArt'

const stops: Record<Module, { copy: string; figure: string; paper: string }> = {
  explore: {
    copy: 'Look inside the motor. Find the magnets, copper windings, and brushes that make the shaft turn.',
    figure: 'Motor cutaway',
    paper: '#e4f2ed',
  },
  lab: {
    copy: 'Wire a series circuit. Move the meter probes and see which parts share the supply voltage.',
    figure: 'Circuit readings',
    paper: '#e7f0f6',
  },
  construct: {
    copy: 'Seat the armature in its housing, align the shaft, and test your assembly under load.',
    figure: 'Assembly order',
    paper: '#eaf0f7',
  },
  'what-if': {
    copy: 'Change the voltage or brake the shaft. Predict the speed, then check it on the test stand.',
    figure: 'Motor response',
    paper: '#eeeaf5',
  },
  investigate: {
    copy: 'The motor has stopped. Probe the leads and use two readings to explain where the current path broke.',
    figure: 'Fault tracing',
    paper: '#f4ebef',
  },
}

function LessonFigure({ id }: { id: Module }) {
  if (id === 'explore') return <ExperimentArt id="motor" />
  return (
    <svg
      className="lesson-figure"
      viewBox="0 0 300 175"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === 'lab' && (
        <>
          <path d="M62 81V48h50l5-8 7 16 7-16 7 16 7-16 7 16 6-8h65v40m0 27v29H62v-33" />
          <path d="M46 83h32m-25 25h18" />
          <path d="m210 88 26 0-13 23zM210 113h26m6-20 12-9m-10 18 12-9" />
          <g fill="currentColor" stroke="none">
            <circle cx="92" cy="48" r="4" />
            <circle cx="185" cy="48" r="4" />
          </g>
          <path className="rail-guide" d="m92 48 0-20h93v20" />
          <text x="111" y="23">
            MEASURE ΔV
          </text>
        </>
      )}
      {id === 'construct' && (
        <>
          <path className="rail-guide" d="M21 92h254" />
          <g transform="translate(60 92)">
            <path
              d="M-13-30h24c10 0 18 13 18 30s-8 30-18 30h-24c-11 0-19-13-19-30s8-30 19-30z"
              className="art-frame"
            />
            <ellipse cx="11" rx="17" ry="30" className="art-tint" />
            <ellipse cx="11" rx="10" ry="20" className="art-paper" />
          </g>
          <path d="M107 89h84v6h-84z" className="art-steel" />
          <rect x="125" y="73" width="49" height="39" rx="7" className="art-accent" />
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <path key={n} d={`m${127 + n * 7} 77 4 31`} />
          ))}
          <ellipse cx="230" cy="92" rx="14" ry="29" className="art-frame" />
          <path d="m241 78 12-2m-12 28 14-3" />
          <text x="34" y="150">
            HOUSING
          </text>
          <text x="118" y="150">
            ARMATURE
          </text>
          <text x="219" y="150">
            CAP
          </text>
        </>
      )}
      {id === 'what-if' && (
        <>
          <path d="M46 31v108h213" />
          <path className="rail-guide" d="M46 104h210M46 68h210M99 35v102m52-102v102m52-102v102" />
          <path d="M47 137h21l172-87" strokeWidth="3.4" />
          {[
            [110, 116],
            [194, 73],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="6" className="art-paper" />
          ))}
          <text x="42" y="23">
            SHAFT SPEED
          </text>
          <text x="186" y="159">
            VOLTAGE →
          </text>
        </>
      )}
      {id === 'investigate' && (
        <>
          <path d="M58 78V42h61l5-7 8 14 8-14 8 14 7-7h66v28m0 45v28h-48m-34 0H58V99" />
          <circle cx="221" cy="92" r="22" className="art-paper" />
          <text x="215" y="97">
            M
          </text>
          <path d="M44 80h28m-21 18h14" />
          <circle cx="139" cy="143" r="4" />
          <circle cx="173" cy="143" r="4" />
          <path className="rail-guide" d="m155 129 12-30h17" />
          <text x="122" y="88">
            OPEN LEAD
          </text>
        </>
      )}
    </svg>
  )
}

export default function GuidedLesson({ progress, motion }: { progress?: Progress; motion: boolean }) {
  const track = useRef<HTMLOListElement>(null)
  const drag = useRef<{ id: number; startX: number; left: number; active: boolean } | null>(null)
  const [position, setPosition] = useState(0)
  const last = route.length - 1
  const active = Math.min(last, Math.max(0, Math.round(position)))
  const next = route.find((id) => !progress?.completed[id])
  const started = Object.keys(progress?.latest ?? {}).length > 0

  function readPosition() {
    const el = track.current
    return el?.clientWidth ? Math.min(last, Math.max(0, el.scrollLeft / el.clientWidth)) : 0
  }
  function scrollToStep(step: number, smooth = motion) {
    const el = track.current
    if (!el) return
    el.scrollTo({
      left: el.clientWidth * Math.min(last, Math.max(0, step)),
      behavior: smooth ? 'smooth' : 'instant',
    })
  }
  function keys(e: KeyboardEvent) {
    let step: number
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') step = active - 1
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') step = active + 1
    else if (e.key === 'Home') step = 0
    else if (e.key === 'End') step = last
    else return
    e.preventDefault()
    scrollToStep(step)
  }
  function beginDrag(e: PointerEvent<HTMLOListElement>) {
    if (e.pointerType !== 'mouse' || e.button !== 0 || (e.target as Element).closest('a,button')) return
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      left: e.currentTarget.scrollLeft,
      active: false,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function moveDrag(e: PointerEvent<HTMLOListElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.startX
    if (!d.active && Math.abs(dx) < 5) return
    d.active = true
    e.currentTarget.dataset.dragging = 'true'
    e.currentTarget.scrollLeft = d.left - dx
  }
  function finishDrag(e: PointerEvent<HTMLOListElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const step = Math.round(readPosition())
    drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId)
    delete e.currentTarget.dataset.dragging
    if (d.active) scrollToStep(step)
  }
  function finishScrub() {
    const el = track.current
    if (!el?.dataset.scrubbing) return
    const step = Math.round(readPosition())
    delete el.dataset.scrubbing
    scrollToStep(step)
  }
  useEffect(() => {
    const el = track.current
    if (!el) return
    let width = el.clientWidth
    const observer = new ResizeObserver(() => {
      const newWidth = el.clientWidth
      if (width !== newWidth && newWidth) {
        width = newWidth
        setPosition(Math.min(last, el.scrollLeft / newWidth))
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [last])

  return (
    <section className="guided-lesson" aria-labelledby="home-lesson">
      <div className="guided-intro" data-reveal="">
        <div>
          <div className="home-kicker">
            Guided learning path{' '}
            {progress && (
              <span className="guided-count">{Object.keys(progress.completed).length} / 5 complete</span>
            )}
          </div>
          <h2 id="home-lesson">One motor, five ways to learn</h2>
          <p>Follow the sequence, or slide to the activity you want.</p>
        </div>
        <a className="home-button quiet" href={`#${next ?? 'explore'}`}>
          {next ? (started ? 'Continue lesson' : 'Start with Explore') : 'Revisit the lesson'}{' '}
          <ArrowRight size={16} />
        </a>
      </div>
      <div
        className="path-carousel"
        role="region"
        aria-label="Motor learning path"
        aria-roledescription="carousel"
        data-reveal=""
      >
        <ol
          ref={track}
          className="path-track"
          tabIndex={0}
          aria-label="Motor activities. Swipe or use the left and right arrow keys."
          onKeyDown={(e) => {
            if (e.target === e.currentTarget && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') keys(e)
          }}
          onScroll={() => setPosition(readPosition())}
          onPointerDown={beginDrag}
          onPointerMove={moveDrag}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onLostPointerCapture={finishDrag}
        >
          {route.map((id, i) => {
            const step = modules[id],
              info = stops[id],
              Icon = step.icon
            return (
              <li
                key={id}
                className="path-slide"
                style={
                  {
                    '--step-color': step.color,
                    '--plate-ink': step.color,
                    '--plate-tint': info.paper,
                    '--plate-fill': '#c9a16f',
                  } as CSSProperties
                }
              >
                <div className="path-copy">
                  <small className="path-index">
                    <Icon size={18} />
                    Activity 0{i + 1} / 05{' '}
                    {progress?.completed[id] && <Check size={16} aria-label="Completed" />}
                  </small>
                  <h3>{step.name}</h3>
                  <p>{info.copy}</p>
                  <a href={`#${id}`} onFocus={() => scrollToStep(i, false)}>
                    Open {step.name} <ArrowUpRight size={17} />
                  </a>
                </div>
                <div className="path-art">
                  <LessonFigure id={id} />
                  <small>{info.figure}</small>
                </div>
              </li>
            )
          })}
        </ol>
        <div className="rail-navigation">
          <button
            type="button"
            aria-label="Previous activity"
            disabled={active === 0}
            onClick={() => scrollToStep(active - 1)}
          >
            <ArrowLeft size={20} />
          </button>
          <div className="path-scrubber">
            <input
              type="range"
              min={0}
              max={last}
              step={0.01}
              value={position}
              aria-label="Slide through learning activities"
              aria-valuetext={`${active + 1} of ${route.length}: ${modules[route[active]].name}`}
              onKeyDown={keys}
              onPointerDown={(e) => {
                if (track.current) track.current.dataset.scrubbing = 'true'
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onChange={(e) => {
                const v = +e.target.value
                scrollToStep(track.current?.dataset.scrubbing ? v : Math.round(v), false)
              }}
              onPointerUp={finishScrub}
              onPointerCancel={finishScrub}
              onLostPointerCapture={finishScrub}
              onBlur={finishScrub}
            />
            <div className="rail-stops">
              {route.map((id, i) => (
                <button
                  type="button"
                  key={id}
                  aria-current={active === i ? 'step' : undefined}
                  aria-label={`Show ${modules[id].name} activity`}
                  onClick={() => scrollToStep(i)}
                >
                  {modules[id].name}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            aria-label="Next activity"
            disabled={active === last}
            onClick={() => scrollToStep(active + 1)}
          >
            <ArrowRight size={20} />
          </button>
        </div>
      </div>
    </section>
  )
}
