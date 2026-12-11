import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { ArrowRight, CheckCircle2, ClipboardList, Lightbulb, RotateCcw } from 'lucide-react'
import { Construct, Explore, Investigate, Lab, WhatIf } from './Activities'
import ResultPlot from './ResultPlot'
import ModelWorkbench from './ModelWorkbenches'
import MechanicsWorkbench from './MechanicsWorkbenches'
import LearningHome from './LearningHome'
import WorkbenchHeader from './WorkbenchHeader'
import ReferencePhoto from './ReferencePhoto'
import { useMotionPreference, useSectionReveals } from './motion'
import './workbench.css'
import { message, modelBenches, modules, post, route } from './lesson'
import type {
  Activity,
  Attempt,
  ModelBench,
  Module,
  Part,
  Progress,
  Session,
  TrialProps,
} from './lesson'

type Page = 'overview' | Module | ModelBench
function isModel(id: string): id is ModelBench {
  return Object.hasOwn(modelBenches, id)
}
const workspaces = {
  lab: Lab,
  construct: Construct,
  'what-if': WhatIf,
  investigate: Investigate,
}
function currentPage(): Page {
  const name = window.location.hash.slice(1)
  return isModel(name) ? name : route.includes(name as Module) ? (name as Module) : 'overview'
}
function accent(module: Module) {
  return { '--accent': modules[module].color } as CSSProperties
}

function trialSettings(activity: Activity): string {
  switch (activity.module) {
    case 'pendulum':
      return `${activity.length_m} m, ${activity.mass_g} g, ${activity.angle_deg}° release on ${activity.world}.`
    case 'gears':
      return `${activity.driver} → ${activity.driven} teeth, ${activity.rpm} rpm input, ${activity.torque_nm} N·m, ${activity.idler ? 'with' : 'without'} idler.`
    case 'hydraulics':
      return `${activity.input_cm2} cm² pump, ${activity.ram_cm2} cm² ram, ${activity.effort_n} N effort, ${activity.load_kg} kg load, ${activity.volume_ml} mL delivered.`
    case 'bulb':
      return `${activity.volts} V setting · ${activity.event === 'switch-on' ? 'switch on from 300 K' : 'open the switch from steady state'}.`
    case 'solar':
      return `${activity.tilt}° panel tilt, ${activity.elevation}° sun elevation, ${activity.irradiance} W/m² direct beam, ${activity.shade}% uniform shade, ${activity.cell_c} °C cells.`
    case 'explore':
      return `Selected principle: ${activity.principle}.`
    case 'lab':
      return `${activity.volts} V supply, ${activity.ohms} Ω resistor, ${activity.links.filter(Boolean).length}/3 wires connected, LED ${activity.forward ? 'forward' : 'reversed'}.`
    case 'construct':
      return `Stations: ${activity.slots.map((part) => part ?? 'empty').join(' → ')}. Shaft angle: ${activity.shaft_angle}°.`
    case 'what-if':
      return `${activity.model === 'motor' ? `Motor supply: ${activity.setting} V at ${activity.load_mnm ?? 10} mN·m` : `Resistor: ${activity.setting} Ω`}. Prediction: ${activity.prediction === 'same' ? 'no change' : activity.prediction}.`
    case 'investigate':
      return `Hypothesis: ${activity.cause.replaceAll('-', ' ')}. Evidence cited: ${activity.evidence.join(', ') || 'none'}.`
  }
}

function History({ progress }: { progress: Progress }) {
  return (
    <section className="panel history">
      <div className="flex items-center justify-between gap-3">
        <h2>Lab notebook</h2>
        <small>Latest 12 trials</small>
      </div>
      {progress.history.length === 0 ? (
        <p>Your observations, test readings and diagnoses will appear here when you save a trial.</p>
      ) : (
        <ol>
          {progress.history.map((a) => {
            const id = a.inputs.module
            const info = isModel(id) ? modelBenches[id] : modules[id]
            return (
              <li key={a.id}>
                <details>
                  <summary>
                    <span className="history-status">
                      {isModel(id) ? (
                        <ClipboardList size={16} />
                      ) : a.result.passed ? (
                        <CheckCircle2 size={16} />
                      ) : (
                        <RotateCcw size={16} />
                      )}
                    </span>
                    <span>
                      <b>{a.result.headline}</b>
                      <small>
                        {info.name} · {new Date(a.recorded_at).toLocaleString()}
                      </small>
                    </span>
                  </summary>
                  <div className="history-detail">
                    <strong>Trial settings</strong>
                    <p>{trialSettings(a.inputs)}</p>
                    <p>{a.result.detail}</p>
                    {Object.entries(a.result.readings).map(([label, value]) => (
                      <span key={label}>
                        {label}: <b>{value}</b>
                      </span>
                    ))}
                    {a.result.plot && (
                      <ResultPlot
                        plot={a.result.plot}
                        referenceLabel={
                          id === 'solar' ? 'Aimed at sun' : id === 'bulb' ? 'At switching' : 'Reference'
                        }
                        trialLabel={isModel(id) ? 'Saved reading' : 'Trial'}
                      />
                    )}
                  </div>
                </details>
                <a href={`#${a.inputs.module}`} aria-label={`Reopen ${info.name}`}>
                  <ArrowRight size={16} />
                </a>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

function Hint({ module }: { module: Module }) {
  const [hint, setHint] = useState<{ source: string; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  async function show() {
    const ctl = new AbortController()
    pending.current = ctl
    setBusy(true)
    setError('')
    try {
      setHint(await post(`hints/${module}`, undefined, ctl.signal))
    } catch (e) {
      if (!ctl.signal.aborted) setError(message(e))
    } finally {
      if (!ctl.signal.aborted) setBusy(false)
    }
  }
  return (
    <section className="panel support">
      <Lightbulb size={19} />
      <h3>Learning guide</h3>
      {hint ? (
        <>
          <small>{hint.source}</small>
          <p>{hint.text}</p>
        </>
      ) : (
        <>
          <p>
            {module === 'explore'
              ? 'Need help connecting the coil to the field?'
              : 'Ask for a hint about this experiment.'}
          </p>
          <button className="secondary" disabled={busy} onClick={show}>
            {busy ? 'Getting hint…' : 'Get a hint'}
          </button>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

function Workspace({
  module,
  session,
  busy,
  save,
  error,
  moving,
}: TrialProps & { module: Module; error: string; moving: boolean }) {
  const i = route.indexOf(module)
  const info = modules[module]
  const Form = module === 'explore' ? null : workspaces[module]
  const [part, setPart] = useState<Part>('housing')
  const last = session.progress.latest[module]
  const parent = i > 0 ? session.progress.completed[route[i - 1]] : null
  const next = route[i + 1]
  return (
    <div style={accent(module)}>
      <header className="work-heading">
        <div className="eyebrow">
          Activity 0{i + 1} / {info.name}
        </div>
        <h1>
          {module === 'explore' ? (
            <>
              Look inside a <em>DC motor</em>
            </>
          ) : (
            info.title
          )}
        </h1>
        <p>{info.intro}</p>
      </header>
      <div className="workspace-grid motor-workspace">
        <div className="work-main">
          {Form ? (
            <Form session={session} busy={busy} save={save} />
          ) : (
            <Explore
              session={session}
              busy={busy}
              save={save}
              selected={part}
              onSelect={setPart}
              moving={moving}
            />
          )}
          {error && (
            <div role="alert" className="panel error">
              {error}
            </div>
          )}
          <div aria-live="polite">
            {last && (
              <section className="panel outcome">
                <div className="eyebrow">
                  Last saved trial · {last.result.passed ? 'Complete' : 'Try again'}
                </div>
                <h2>{last.result.headline}</h2>
                <p>{last.result.detail}</p>
                {Object.keys(last.result.readings).length > 0 && (
                  <dl className="readings">
                    {Object.entries(last.result.readings).map(([name, value]) => (
                      <div key={name}>
                        <dt>{name}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {last.result.plot && <ResultPlot plot={last.result.plot} />}
              </section>
            )}
          </div>
          {session.progress.completed[module] && (
            <a className="continue" href={`#${next ?? 'notebook'}`}>
              {next ? `Continue to ${modules[next].name}` : 'Return to your notebook'}
              <ArrowRight size={16} />
            </a>
          )}
        </div>
        <aside className="work-aside">
          <ReferencePhoto module={module} part={part} onSelect={setPart} />
          <section className="panel support bench-record">
            <ClipboardList size={19} />
            <h3>Lab notebook</h3>
            {parent ? (
              <>
                <small>Carried from {modules[route[i - 1]].name}</small>
                <p>{parent.result.headline}.</p>
                {Object.entries(parent.result.readings).map(([key, value]) => (
                  <div className="context-reading" key={key}>
                    {key}
                    <b>{value}</b>
                  </div>
                ))}
              </>
            ) : (
              <p>
                {last
                  ? last.result.headline
                  : 'Record a trial to keep its settings and results with this motor lesson.'}
              </p>
            )}
            <a className="demo-link" href="#notebook">
              Open notebook <ArrowRight size={14} />
            </a>
          </section>
          <Hint module={module} />
        </aside>
      </div>
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState(currentPage)
  const [session, setSession] = useState<Session | null>(null)
  const [bootError, setBootError] = useState('')
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState<{ module: Activity['module']; text: string } | null>(null)
  const sending = useRef(false)
  const motion = useMotionPreference()
  const workbench = useRef<HTMLElement>(null)
  useSectionReveals(
    workbench,
    motion.moving,
    `${page}/${session?.progress.total ?? 'loading'}`,
    '.work-main > .panel, .work-aside > *, .outcome',
  )
  const retries = useRef(new Map<Activity['module'], { payload: string; id: string }>())
  useEffect(() => {
    const title =
      page === 'overview'
        ? 'Learning studio'
        : isModel(page)
          ? modelBenches[page].name
          : modules[page].name
    document.title = `BLACKBOX · ${title}`
  }, [page])
  useEffect(() => {
    const visit = () => {
      setPage(currentPage())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', visit)
    return () => window.removeEventListener('hashchange', visit)
  }, [])
  useEffect(() => {
    const ctl = new AbortController()
    setBootError('')
    const open = () => post<Session>('session', undefined, ctl.signal)
    // The first two tabs must not mint competing profiles for the same browser.
    async function load() {
      try {
        const data = await (navigator.locks ? navigator.locks.request('blackbox-profile', open) : open())
        if (!ctl.signal.aborted) setSession(data)
      } catch (e) {
        if (!ctl.signal.aborted) setBootError(message(e))
      }
    }
    void load()
    return () => ctl.abort()
  }, [reload])

  async function save(activity: Activity) {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setSaveError(null)
    try {
      const payload = JSON.stringify(activity)
      const prior = retries.current.get(activity.module)
      const id = prior?.payload === payload ? prior.id : crypto.randomUUID()
      retries.current.set(activity.module, { payload, id })
      const data = await post<{ attempt: Attempt; progress: Progress }>('attempts', {
        request_id: id,
        activity,
      })
      retries.current.delete(activity.module)
      setSession((current) => current && { ...current, progress: data.progress })
    } catch (e) {
      setSaveError({ module: activity.module, text: message(e) })
    } finally {
      sending.current = false
      setBusy(false)
    }
  }
  if (page === 'overview') {
    return (
      <LearningHome
        motion={motion}
        progress={session?.progress}
        notebook={
          session ? (
            <History progress={session.progress} />
          ) : (
            <section className="panel history">
              <h2>Lab notebook</h2>
              <p role="status">{bootError || 'Loading your learning record…'}</p>
              {bootError && (
                <button type="button" className="secondary" onClick={() => setReload((n) => n + 1)}>
                  Retry connection
                </button>
              )}
            </section>
          )
        }
      />
    )
  }
  return (
    <div className="workbench-shell" data-motion={motion.moving ? 'on' : 'off'}>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to workspace
      </a>
      <WorkbenchHeader page={page} progress={session?.progress} motion={motion} />
      <main ref={workbench} className="workbench-width bench-main" id="main" tabIndex={-1}>
        {!session ? (
          <section className="panel boot">
            <h1>Opening your workbench</h1>
            <p role="status">{bootError || 'Loading your learning record…'}</p>
            {bootError && (
              <button className="secondary" onClick={() => setReload((n) => n + 1)}>
                Retry connection
              </button>
            )}
          </section>
        ) : page === 'gears' || page === 'pendulum' || page === 'hydraulics' ? (
          <MechanicsWorkbench
            key={page}
            id={page}
            session={session}
            busy={busy}
            save={save}
            error={saveError?.module === page ? saveError.text : ''}
          />
        ) : isModel(page) ? (
          <ModelWorkbench
            key={page}
            id={page}
            session={session}
            busy={busy}
            save={save}
            error={saveError?.module === page ? saveError.text : ''}
          />
        ) : (
          <Workspace
            key={page}
            moving={motion.moving}
            module={page}
            session={session}
            save={save}
            busy={busy}
            error={saveError?.module === page ? saveError.text : ''}
          />
        )}
        <footer>
          BLACKBOX <span>Don’t just learn it. Experience it.</span>
        </footer>
      </main>
    </div>
  )
}
