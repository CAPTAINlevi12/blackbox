import { useState, type ReactNode } from 'react'
import { ArrowRight, BookOpen } from 'lucide-react'
import { BenchPage, Range, Readouts } from './BenchUI'
import Simulation from './Simulation'
import { usePreview } from './usePreview'
import type {
  GearReading,
  GearSettings,
  LiftReading,
  LiftSettings,
  PendulumReading,
  PendulumSettings,
  TrialProps,
} from './lesson'

type Props = TrialProps & { error: string }

function FieldNote({
  title,
  children,
  source,
  href,
}: {
  title: string
  children: ReactNode
  source: string
  href: string
}) {
  return (
    <section className="panel support">
      <BookOpen size={19} />
      <h3>{title}</h3>
      <p>{children}</p>
      <a className="source-link" href={href} target="_blank" rel="noreferrer">
        {source}
      </a>
    </section>
  )
}

function SaveReading({
  name,
  busy,
  ready,
  error,
  retry,
  save,
}: {
  name: string
  busy: boolean
  ready: boolean
  error?: string
  retry: () => void
  save: () => void
}) {
  return (
    <>
      <button type="button" className="primary" disabled={busy || !ready} onClick={save}>
        Record {name} reading <ArrowRight size={15} />
      </button>
      {error && (
        <p className="error" role="alert">
          {error}{' '}
          <button type="button" className="text-button" onClick={retry}>
            Retry model
          </button>
        </p>
      )}
    </>
  )
}

function Choice<T extends number>({
  name,
  value,
  choices,
  unit,
  change,
}: {
  name: string
  value: T
  choices: readonly T[]
  unit: string
  change: (value: T) => void
}) {
  return (
    <label className="field">
      {name}
      <select value={value} onChange={(e) => change(Number(e.target.value) as T)}>
        {choices.map((n) => (
          <option key={n} value={n}>
            {n} {unit}
          </option>
        ))}
      </select>
    </label>
  )
}

function PendulumBench({ session, busy, save, error }: Props) {
  const last = session.progress.models?.pendulum
  const prior = last?.inputs.module === 'pendulum' ? last.inputs : null
  const [settings, setSettings] = useState<PendulumSettings>({
    length_m: prior?.length_m ?? 1,
    mass_g: prior?.mass_g ?? 150,
    angle_deg: prior?.angle_deg ?? 25,
    world: prior?.world ?? 'earth',
  })
  const [running, setRunning] = useState(false)
  const { data, error: issue, retry } = usePreview<PendulumReading>('models/pendulum/preview', settings)
  function change(update: Partial<PendulumSettings>) {
    setRunning(false)
    setSettings((old) => ({ ...old, ...update }))
  }
  return (
    <BenchPage
      id="pendulum"
      last={last}
      error={error}
      guide={
        <FieldNote
          title="Length versus mass"
          source="OpenStax · Pendulums"
          href="https://openstax.org/books/university-physics-volume-1/pages/15-4-pendulums"
        >
          Start on Earth with a 0.50 m pendulum. Increase the length to 2.00 m and the period doubles.
          Double the mass instead: the period stays the same, but the stored energy doubles. At large
          angles, compare the period with the small-angle estimate.
        </FieldNote>
      }
    >
      <section className="panel">
        <div className="panel-label">Oscillation stand / release from rest</div>
        <Simulation
          kind="pendulum"
          settings={settings}
          reading={data}
          running={running}
          onPull={(angle_deg) => change({ angle_deg })}
          onRelease={() => setRunning(true)}
          onStop={() => setRunning(false)}
        />
        <Readouts
          values={[
            [
              'Full period',
              data ? (data.period_s === null ? 'At rest' : `${data.period_s.toFixed(3)} s`) : '—',
            ],
            ['Peak speed', data ? `${data.peak_m_s.toFixed(2)} m/s` : '—'],
            ['Stored energy', data ? `${data.energy_j.toFixed(3)} J` : '—'],
            ['Small-angle estimate', data ? `${data.small_period_s.toFixed(3)} s` : '—'],
          ]}
        />
        <div className="model-controls">
          <Range
            name="String length"
            value={settings.length_m}
            min={0.25}
            max={2}
            step={0.05}
            unit="m"
            change={(length_m) => change({ length_m })}
          />
          <Range
            name="Bob mass"
            value={settings.mass_g}
            min={50}
            max={500}
            step={25}
            unit="g"
            change={(mass_g) => change({ mass_g })}
          />
          <Range
            name="Release angle"
            value={settings.angle_deg}
            min={-75}
            max={75}
            unit="°"
            change={(angle_deg) => change({ angle_deg })}
          />
        </div>
        <div className="segments" aria-label="Gravity">
          {(['earth', 'moon', 'mars'] as const).map((world) => (
            <button
              key={world}
              type="button"
              aria-pressed={settings.world === world}
              onClick={() => change({ world })}
            >
              {world[0].toUpperCase() + world.slice(1)}
            </button>
          ))}
        </div>
        <p className="small-note">
          Ideal point bob and massless string. Gravity: {data ? `${data.gravity} m/s²` : '—'}. A period
          is one complete out-and-back swing.
        </p>
        <SaveReading
          name="pendulum"
          busy={busy}
          ready={!!data}
          error={issue}
          retry={retry}
          save={() => save({ module: 'pendulum', ...settings })}
        />
      </section>
    </BenchPage>
  )
}

function GearBench({ session, busy, save, error }: Props) {
  const last = session.progress.models?.gears
  const prior = last?.inputs.module === 'gears' ? last.inputs : null
  const [settings, setSettings] = useState<GearSettings>({
    driver: prior?.driver ?? 12,
    driven: prior?.driven ?? 36,
    rpm: prior?.rpm ?? 90,
    torque_nm: prior?.torque_nm ?? 0.5,
    idler: prior?.idler ?? false,
  })
  const [running, setRunning] = useState(true),
    [steps, setSteps] = useState(0)
  const { data, error: issue, retry } = usePreview<GearReading>('models/gears/preview', settings)
  function change(update: Partial<GearSettings>) {
    setSettings((s) => ({ ...s, ...update }))
  }
  function step() {
    setRunning(false)
    setSteps((s) => s + 1)
  }
  function toggleIdler() {
    setSettings((s) => ({ ...s, idler: !s.idler }))
  }
  return (
    <BenchPage
      id="gears"
      last={last}
      error={error}
      guide={
        <FieldNote
          title="Count teeth, not wheels"
          source="KHK · Gear trains"
          href="https://khkgears.net/new/gear_knowledge/gear_technical_reference/gear-trains.html"
        >
          Drive a 36-tooth wheel with a 12-tooth wheel at 90 rpm. The output turns at 30 rpm in the
          opposite direction. Fit the 20-tooth idler: the direction changes, but the speed ratio does
          not.
        </FieldNote>
      }
    >
      <section className="panel">
        <div className="panel-label">Transmission / external spur gears</div>
        <Simulation
          kind="gears"
          settings={settings}
          reading={data}
          running={running}
          steps={steps}
          onStep={step}
          onToggle={() => setRunning((r) => !r)}
          onIdler={toggleIdler}
        />
        <Readouts
          values={[
            ['Reduction', data ? `${data.ratio.toFixed(2)}:1` : '—'],
            ['Output speed', data ? `${data.output_rpm.toFixed(1)} rpm` : '—'],
            ['Output torque', data ? `${data.output_torque_nm.toFixed(2)} N·m` : '—'],
            ['Shaft power', data ? `${data.power_w.toFixed(2)} W` : '—'],
          ]}
        />
        <div className="model-controls">
          <Choice
            name="Input gear"
            value={settings.driver}
            choices={[12, 18, 24] as const}
            unit="teeth"
            change={(driver) => change({ driver })}
          />
          <Choice
            name="Output gear"
            value={settings.driven}
            choices={[18, 24, 36, 48] as const}
            unit="teeth"
            change={(driven) => change({ driven })}
          />
          <Range
            name="Input speed"
            min={-120}
            max={120}
            step={5}
            unit="rpm"
            value={settings.rpm}
            change={(rpm) => change({ rpm })}
          />
          <Range
            name="Input torque"
            min={0.1}
            max={2}
            step={0.1}
            unit="N·m"
            value={settings.torque_nm}
            change={(torque_nm) => change({ torque_nm })}
          />
        </div>
        <label className="inline-choice">
          <input type="checkbox" checked={settings.idler} onChange={toggleIdler} />
          Fit a 20-tooth idler
        </label>
        <p className="small-note">
          Readings describe the configured drive, even when animation is paused. The model conserves
          power and ignores friction and backlash.
        </p>
        <SaveReading
          name="gear"
          busy={busy}
          ready={!!data}
          error={issue}
          retry={retry}
          save={() => save({ module: 'gears', ...settings })}
        />
      </section>
    </BenchPage>
  )
}

function LiftBench({ session, busy, save, error }: Props) {
  const last = session.progress.models?.hydraulics
  const prior = last?.inputs.module === 'hydraulics' ? last.inputs : null
  const [settings, setSettings] = useState<LiftSettings>({
    input_cm2: prior?.input_cm2 ?? 2,
    ram_cm2: prior?.ram_cm2 ?? 20,
    effort_n: prior?.effort_n ?? 50,
    load_kg: prior?.load_kg ?? 40,
    volume_ml: prior?.volume_ml ?? 0,
  })
  const [action, setAction] = useState('Press the pump to deliver oil to the ram.')
  const { data, error: issue, retry } = usePreview<LiftReading>('models/hydraulics/preview', settings)
  function change(update: Partial<LiftSettings>) {
    setSettings((s) => ({ ...s, ...update }))
    setAction('Check the available pressure, then try a stroke.')
  }
  function resize(update: Partial<LiftSettings>) {
    setSettings((s) => ({ ...s, ...update, volume_ml: 0 }))
    setAction('Cylinder changed. The ram starts empty.')
  }
  function pump() {
    if (!data) return
    if (data.next_volume_ml === settings.volume_ml) {
      setAction(
        data.status === 'At upper stop'
          ? 'The ram is at its travel stop. Open the release valve to lower it.'
          : 'The load holds. Increase effort or use a larger ram.',
      )
      return
    }
    setAction(
      `Stroke delivered ${data.next_volume_ml - settings.volume_ml} mL. The check valve holds the platform.`,
    )
    setSettings((s) => ({ ...s, volume_ml: data.next_volume_ml }))
  }
  function drain() {
    setSettings((s) => ({ ...s, volume_ml: 0 }))
    setAction('Release valve opened. The oil returns to the reservoir.')
  }
  return (
    <BenchPage
      id="hydraulics"
      last={last}
      error={error}
      guide={
        <FieldNote
          title="Trade distance for force"
          source="OpenStax · Pascal’s principle"
          href="https://openstax.org/books/university-physics-volume-1/pages/14-3-pascals-principle-and-hydraulics"
        >
          With a 2 cm² pump and 20 cm² ram, 50 N gives 500 N of available lifting force. A 50 mm input
          stroke raises the platform only 5 mm. Reduce effort after lifting: the check valve holds the
          load.
        </FieldNote>
      }
    >
      <section className="panel">
        <div className="panel-label">Fluid bench / manual pump and check valve</div>
        <Simulation kind="hydraulics" settings={settings} reading={data} onPump={pump} onDrain={drain} />
        <Readouts
          values={[
            ['Available pressure', data ? `${data.available_kpa.toFixed(1)} kPa` : '—'],
            ['Required effort', data ? `${data.required_n.toFixed(2)} N` : '—'],
            ['Lift capacity', data ? `${data.capacity_n.toFixed(0)} N` : '—'],
            ['Ram travel', data ? `${data.height_mm.toFixed(1)} mm` : '—'],
          ]}
        />
        <div className="model-controls">
          <Choice
            name="Pump area"
            value={settings.input_cm2}
            choices={[2, 4, 6] as const}
            unit="cm²"
            change={(input_cm2) => resize({ input_cm2 })}
          />
          <Choice
            name="Ram area"
            value={settings.ram_cm2}
            choices={[12, 20, 32] as const}
            unit="cm²"
            change={(ram_cm2) => resize({ ram_cm2 })}
          />
          <Range
            name="Pump effort"
            value={settings.effort_n}
            min={0}
            max={150}
            unit="N"
            change={(effort_n) => change({ effort_n })}
          />
          <Range
            name="Platform load"
            value={settings.load_kg}
            min={5}
            max={100}
            unit="kg"
            change={(load_kg) => change({ load_kg })}
          />
        </div>
        <p className="probe-status" role="status">
          {action}
        </p>
        <p className="small-note">
          50 mm pump stroke · 80 mm ram travel limit. Ideal incompressible fluid; no leakage or friction.
          Available pressure is the pump’s capacity, not the static pressure held by the load.
        </p>
        <SaveReading
          name="lift"
          busy={busy}
          ready={!!data}
          error={issue}
          retry={retry}
          save={() => save({ module: 'hydraulics', ...settings })}
        />
      </section>
    </BenchPage>
  )
}

export default function MechanicsWorkbench(props: Props & { id: 'pendulum' | 'gears' | 'hydraulics' }) {
  switch (props.id) {
    case 'pendulum':
      return <PendulumBench {...props} />
    case 'gears':
      return <GearBench {...props} />
    case 'hydraulics':
      return <LiftBench {...props} />
  }
}
