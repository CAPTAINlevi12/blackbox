import type { ReactNode } from 'react'
import { ArrowRight, Check, ClipboardList } from 'lucide-react'
import { modelBenches, type Attempt, type ModelBench } from './lesson'

export function Range({
  name,
  value,
  unit,
  min,
  max,
  step = 1,
  change,
}: {
  name: string
  value: number
  unit: string
  min: number
  max: number
  step?: number
  change: (value: number) => void
}) {
  return (
    <label className="model-range">
      <span>
        {name}
        <output>
          {value} {unit}
        </output>
      </span>
      <input
        aria-label={name}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  )
}

export function Readouts({ values }: { values: [string, string][] }) {
  return (
    <dl className="model-readouts">
      {values.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Notebook({ last }: { last?: Attempt }) {
  return (
    <section className="panel support">
      <ClipboardList size={19} />
      <h3>Last recorded reading</h3>
      <div aria-live="polite">
        {last ? (
          <>
            <p className="saved-title">
              <Check size={15} />
              {last.result.headline}
            </p>
            {Object.entries(last.result.readings).map(([name, value]) => (
              <div className="context-reading" key={name}>
                {name}
                <b>{value}</b>
              </div>
            ))}
          </>
        ) : (
          <p>Record a reading to keep the settings and measurements in your notebook.</p>
        )}
      </div>
      <a className="demo-link" href="#overview">
        All notebook entries <ArrowRight size={13} />
      </a>
    </section>
  )
}

export function BenchPage({
  id,
  last,
  error,
  children,
  guide,
}: {
  id: ModelBench
  last?: Attempt
  error: string
  children: ReactNode
  guide: ReactNode
}) {
  const bench = modelBenches[id]
  return (
    <>
      <header className="work-heading">
        <div className="eyebrow">Model bench / {bench.subject}</div>
        <h1>{bench.name}</h1>
        <p>{bench.description}</p>
      </header>
      <div className="workspace-grid">
        <div className="work-main">
          {children}
          {error && (
            <p className="panel error" role="alert">
              {error}
            </p>
          )}
        </div>
        <aside className="work-aside">
          {guide}
          <Notebook last={last} />
        </aside>
      </div>
    </>
  )
}
