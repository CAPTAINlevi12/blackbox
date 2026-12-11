import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  ClipboardList,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sun,
} from 'lucide-react'
import ResultPlot from './ResultPlot'
import Simulation from './Simulation'
import { usePreview } from './usePreview'
import type {
  Attempt,
  BulbReading,
  BulbSettings,
  ModelBench,
  SolarReading,
  SolarSettings,
  TrialProps,
} from './lesson'

const standardSun: SolarSettings = { irradiance: 1000, elevation: 45, tilt: 45, shade: 0, cell_c: 25 }
const bulbParts = {
  filament: [
    'Tungsten filament',
    'A thin coiled wire turns electrical energy into heat. As it gets hotter, its resistance rises.',
  ],
  glass: [
    'Glass envelope',
    'The sealed envelope keeps oxygen away from the incandescent filament. Lift the glass in this cutaway to see the coil.',
  ],
  base: [
    'Screw base',
    'The central contact and the threaded shell connect the two filament leads to opposite sides of the supply.',
  ],
} as const
const solarParts = {
  cells: [
    'Silicon cells',
    'Light absorbed by the cells produces charge carriers. Fine metal fingers collect the current.',
  ],
  frame: [
    'Frame and hinge',
    'The hinge sets the panel tilt. With its face perpendicular to the direct beam, the panel intercepts the most light.',
  ],
  junction: [
    'Junction box',
    'The rear box collects the module connections and provides DC output leads. Orbit underneath to inspect it.',
  ],
} as const

function Range({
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
  change: (n: number) => void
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

function Readouts({ values }: { values: [string, string][] }) {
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

function Inspect<K extends string>({
  spec,
  part,
  select,
}: {
  spec: Record<K, readonly [string, string]>
  part: K
  select: (key: K) => void
}) {
  return (
    <section className="panel support">
      <BookOpen size={19} />
      <h3>Inspect the model</h3>
      <div className="segments">
        {(Object.keys(spec) as K[]).map((key) => (
          <button key={key} type="button" aria-pressed={part === key} onClick={() => select(key)}>
            {spec[key][0]}
          </button>
        ))}
      </div>
      <p aria-live="polite">{spec[part][1]}</p>
    </section>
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
            {Object.entries(last.result.readings).map(([name, val]) => (
              <div className="context-reading" key={name}>
                {name}
                <b>{val}</b>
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

function BenchPage({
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
  const lamp = id === 'bulb'
  return (
    <>
      <header className="work-heading">
        <div className="eyebrow">
          Model bench / {lamp ? '02 · Thermal emission' : '03 · Photovoltaics'}
        </div>
        <h1>{lamp ? 'Electric bulb' : 'Solar panel'}</h1>
        <p>
          {lamp
            ? 'Why does a cold bulb draw so much current? Record its first five seconds, then watch what happens after power is removed.'
            : 'Aim a 100 W panel at a direct beam, then change the light filter and cell temperature. Measure the available DC power.'}
        </p>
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

function BulbWorkbench({ session, busy, save, error }: TrialProps & { error: string }) {
  const last = session.progress.models?.bulb
  const prior = last?.inputs.module === 'bulb' ? last.inputs : null
  const [settings, setSettings] = useState<BulbSettings>({
    volts: prior?.volts ?? 6,
    event: prior?.event ?? 'switch-on',
  })
  const {
    data,
    error: previewError,
    retry,
  } = usePreview<{ samples: BulbReading[] }>('models/bulb/preview', settings)
  const samples = data?.samples
  const [sample, setSample] = useState(prior?.sample ?? 0)
  const [playback, setPlayback] = useState<{ from: number } | null>(prior ? null : { from: 0 })
  const [slow, setSlow] = useState(false)
  const [glass, setGlass] = useState(true)
  const [part, setPart] = useState<keyof typeof bulbParts>('filament')
  const [channel, setChannel] = useState<'amps' | 'kelvin'>('amps')
  const value = samples?.[sample]

  useEffect(() => {
    if (!samples || !playback) return
    let index = playback.from,
      elapsed = samples[index].time,
      previous = performance.now()
    const clock = () => {
      previous = performance.now()
    }
    document.addEventListener('visibilitychange', clock)
    const timer = window.setInterval(() => {
      const now = performance.now(),
        dt = (now - previous) / 1000
      previous = now
      if (document.hidden) return
      elapsed += dt * (slow ? 0.25 : 1)
      while (index + 1 < samples.length && samples[index + 1].time <= elapsed) index++
      setSample(index)
      if (index === samples.length - 1) setPlayback(null)
    }, 25)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', clock)
    }
  }, [samples, playback, slow])

  function run(next: BulbSettings) {
    setSettings(next)
    setSample(0)
    setPlayback({ from: 0 })
  }
  function scrub(index: number) {
    setPlayback(null)
    setSample(index)
  }
  function selectPart(p: keyof typeof bulbParts) {
    setPart(p)
  }
  const on = settings.event === 'switch-on'
  return (
    <BenchPage
      id="bulb"
      last={last}
      error={error}
      guide={
        <>
          <Inspect spec={bulbParts} part={part} select={selectPart} />
          <section className="panel support">
            <h3>Try a cold start</h3>
            <p>
              At 6 V, replay the switch-on and pause at the first sample. Compare the ammeter at 0 s and
              5 s. Then cut power: the current stops before the glow fades.
            </p>
            <a
              className="source-link"
              href="https://personal.tcu.edu/ystrzhemechn/classes/2010/summer/Labs/lab22.htm"
              target="_blank"
              rel="noreferrer"
            >
              Tungsten resistance data · TCU
            </a>
          </section>
        </>
      }
    >
      <section className="panel">
        <div className="bench-title">
          <div className="panel-label">Lamp holder / 6 V · 3 W rated</div>
          <Lightbulb size={20} />
        </div>
        <Simulation
          kind="bulb"
          volts={settings.volts}
          powered={on}
          glass={glass}
          reading={value ?? null}
          onPower={() => run({ ...settings, event: on ? 'switch-off' : 'switch-on' })}
          onPart={selectPart}
        />
        <div className="bench-actions">
          <button
            type="button"
            className="secondary"
            aria-pressed={!glass}
            onClick={() => setGlass(!glass)}
          >
            {glass ? 'Lift glass envelope' : 'Replace glass envelope'}
          </button>
          <span>Filament colour is illustrative.</span>
        </div>
        <Readouts
          values={[
            ['Current', value ? `${value.amps.toFixed(3)} A` : '—'],
            ['Filament', value ? `${Math.round(value.kelvin)} K` : '—'],
            ['Resistance', value ? `${value.ohms.toFixed(2)} Ω` : '—'],
            ['Power', value ? `${value.watts.toFixed(2)} W` : '—'],
          ]}
        />
        <Range
          name="Lamp supply"
          min={0}
          max={6}
          step={0.25}
          value={settings.volts}
          unit="V"
          change={(volts) => run({ ...settings, volts })}
        />
        <div className="segments" aria-label="Switching experiment">
          <button
            type="button"
            aria-pressed={on}
            onClick={() => run({ ...settings, event: 'switch-on' })}
          >
            Switch on from cold
          </button>
          <button
            type="button"
            aria-pressed={!on}
            onClick={() => run({ ...settings, event: 'switch-off' })}
          >
            Cut power from hot
          </button>
        </div>
        <p className="small-note">
          {on
            ? 'Each run starts at 300 K, then applies the selected voltage.'
            : 'Each run starts at the selected voltage’s equilibrium temperature, then opens the switch.'}
        </p>
        {previewError && (
          <p role="alert" className="error">
            {previewError}{' '}
            <button type="button" onClick={retry}>
              Retry recording
            </button>
          </p>
        )}
      </section>
      <section className="panel">
        <div className="bench-title">
          <h2>Switching recorder</h2>
          <output className="bench-clock">{value ? `${value.time.toFixed(3)} s` : '— s'}</output>
        </div>
        <div className="bench-actions">
          <button
            type="button"
            className="secondary"
            disabled={!samples}
            onClick={() => {
              if (playback) setPlayback(null)
              else {
                const from = sample === (samples?.length ?? 0) - 1 ? 0 : sample
                setSample(from)
                setPlayback({ from })
              }
            }}
          >
            {playback ? <Pause size={15} /> : <Play size={15} />}{' '}
            {playback ? 'Pause recording' : 'Play recording'}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={!samples}
            onClick={() => {
              setSample(0)
              setPlayback({ from: 0 })
            }}
          >
            <RotateCcw size={14} />
            Replay
          </button>
          <button
            type="button"
            className="secondary"
            aria-pressed={slow}
            onClick={() => {
              setSlow(!slow)
              if (playback) setPlayback({ from: sample })
            }}
          >
            ¼ speed
          </button>
        </div>
        <label className="model-range">
          <span>
            Inspect sample <output>{value ? `${value.time.toFixed(3)} s` : '—'}</output>
          </span>
          <input
            aria-label="Inspect sample"
            type="range"
            min={0}
            max={(samples?.length ?? 1) - 1}
            disabled={!samples}
            value={sample}
            onChange={(e) => scrub(+e.target.value)}
          />
        </label>
        <div className="segments">
          <button type="button" aria-pressed={channel === 'amps'} onClick={() => setChannel('amps')}>
            Current trace
          </button>
          <button type="button" aria-pressed={channel === 'kelvin'} onClick={() => setChannel('kelvin')}>
            Temperature trace
          </button>
        </div>
        {samples && value && (
          <ResultPlot
            referenceLabel="At switching"
            trialLabel="Selected sample"
            plot={{
              x_label: 'Time (s)',
              y_label: channel === 'amps' ? 'Current (A)' : 'Temperature (K)',
              points: samples.map((p) => [p.time, p[channel]]),
              baseline: [0, samples[0][channel]],
              trial: [value.time, value[channel]],
            }}
          />
        )}
        <button
          type="button"
          className="primary"
          disabled={!value || busy}
          onClick={() => {
            setPlayback(null)
            save({ module: 'bulb', ...settings, sample })
          }}
        >
          Record bulb reading <ArrowRight size={15} />
        </button>
      </section>
    </BenchPage>
  )
}

function SolarWorkbench({ session, busy, save, error }: TrialProps & { error: string }) {
  const last = session.progress.models?.solar
  const prior = last?.inputs.module === 'solar' ? last.inputs : standardSun
  const [settings, setSettings] = useState<SolarSettings>(() => ({
    tilt: prior.tilt,
    elevation: prior.elevation,
    cell_c: prior.cell_c,
    shade: prior.shade,
    irradiance: prior.irradiance,
  }))
  const [part, setPart] = useState<keyof typeof solarParts>('cells')
  const [reference, setReference] = useState<{ reading: SolarReading; settings: SolarSettings } | null>(
    null,
  )
  const { data, error: previewError, retry } = usePreview<SolarReading>('models/solar/preview', settings)
  function change(key: keyof SolarSettings, val: number) {
    setSettings((old) => (old[key] === val ? old : { ...old, [key]: val }))
  }
  function align() {
    setSettings((old) => ({ ...old, tilt: 90 - old.elevation }))
  }
  const optimum = 90 - settings.elevation
  const peak = data?.curve.find(([angle]) => angle === optimum)?.[1] ?? 0
  return (
    <BenchPage
      id="solar"
      last={last}
      error={error}
      guide={
        <>
          <Inspect spec={solarParts} part={part} select={setPart} />
          <section className="panel support">
            <h3>Try a controlled comparison</h3>
            <p>
              Aim at the sun and pin a reference. Add a 50% light filter. Next, heat the cells to 50 °C
              without changing the light. Which change costs more watts?
            </p>
            <p>
              This direct-beam model uses a uniform filter. It does not model individual shaded cells,
              bypass diodes, diffuse light or inverter losses.
            </p>
            <a
              className="source-link"
              href="https://pvlib-python.readthedocs.io/en/stable/reference/generated/pvlib.pvsystem.pvwatts_dc.html"
              target="_blank"
              rel="noreferrer"
            >
              PVWatts DC equation · pvlib
            </a>
          </section>
        </>
      }
    >
      <section className="panel">
        <div className="bench-title">
          <div className="panel-label">PV module / 100 W at reference conditions</div>
          <Sun size={20} />
        </div>
        <Simulation
          kind="solar"
          settings={settings}
          watts={data?.watts ?? null}
          onTilt={(v) => change('tilt', v)}
          onAlign={align}
          onPart={setPart}
        />
        <div className="bench-actions">
          <button type="button" className="secondary" onClick={align}>
            Aim at sun
          </button>
          <button type="button" className="secondary" onClick={() => setSettings(standardSun)}>
            Reset to reference sun
          </button>
        </div>
        <Readouts
          values={[
            ['Available DC', data ? `${data.watts.toFixed(2)} W` : '—'],
            ['Beam at panel', data ? `${data.plane.toFixed(0)} W/m²` : '—'],
            ['Light at cells', data ? `${data.effective.toFixed(0)} W/m²` : '—'],
            ['Incidence', data ? `${data.incidence}°` : '—'],
          ]}
        />
        <div className="model-controls">
          <Range
            name="Panel tilt"
            value={settings.tilt}
            min={0}
            max={90}
            unit="°"
            change={(v) => change('tilt', v)}
          />
          <Range
            name="Sun elevation"
            value={settings.elevation}
            min={5}
            max={90}
            unit="°"
            change={(v) => change('elevation', v)}
          />
          <Range
            name="Direct beam"
            value={settings.irradiance}
            min={0}
            max={1000}
            step={25}
            unit="W/m²"
            change={(v) => change('irradiance', v)}
          />
          <Range
            name="Uniform shade"
            value={settings.shade}
            min={0}
            max={100}
            unit="%"
            change={(v) => change('shade', v)}
          />
          <Range
            name="Cell temperature"
            value={settings.cell_c}
            min={-10}
            max={75}
            unit="°C"
            change={(v) => change('cell_c', v)}
          />
        </div>
        {previewError && (
          <p role="alert" className="error">
            {previewError}{' '}
            <button type="button" onClick={retry}>
              Retry model
            </button>
          </p>
        )}
      </section>
      <section className="panel">
        <h2>Tilt sweep</h2>
        <p className="small-note">
          Only the panel tilt varies along this curve. The source and panel face the same compass
          direction.
        </p>
        {data && (
          <ResultPlot
            referenceLabel="Aimed at sun"
            trialLabel="Current tilt"
            plot={{
              x_label: 'Panel tilt (°)',
              y_label: 'DC power (W)',
              points: data.curve,
              baseline: [optimum, peak],
              trial: [settings.tilt, data.watts],
            }}
          />
        )}
        <div className="bench-actions">
          <button
            type="button"
            className="secondary"
            disabled={!data}
            onClick={() => data && setReference({ settings, reading: data })}
          >
            {reference ? 'Replace pinned reference' : 'Pin reference'}
          </button>
          <button
            type="button"
            className="primary"
            disabled={!data || busy}
            onClick={() => save({ module: 'solar', ...settings })}
          >
            Record solar reading <ArrowRight size={15} />
          </button>
        </div>
        {reference && (
          <div className="reference-readout">
            <small>Pinned reference</small>
            <p>
              {reference.reading.watts.toFixed(2)} W at {reference.settings.tilt}° tilt,{' '}
              {reference.settings.elevation}° sun, {reference.settings.irradiance} W/m²,{' '}
              {reference.settings.shade}% shade and {reference.settings.cell_c} °C.
            </p>
            {data && <b>Difference: {(data.watts - reference.reading.watts).toFixed(2)} W</b>}
          </div>
        )}
      </section>
    </BenchPage>
  )
}

export default function ModelWorkbench(props: TrialProps & { id: ModelBench; error: string }) {
  return props.id === 'bulb' ? <BulbWorkbench {...props} /> : <SolarWorkbench {...props} />
}
