import { useMemo, useState } from 'react'
import { ArrowRight, GripVertical, RotateCw, X } from 'lucide-react'
import Simulation from './Simulation'
import {
  partIds,
  parts,
  stations,
  terminals,
  type ModelPreview,
  type ProbePair,
} from './simulation/types'
import { usePreview } from './usePreview'
import PhotoExplorer from './PhotoExplorer'
import type {
  Circuit,
  Diagnosis,
  Direction,
  EvidenceId,
  Part,
  Prediction,
  Principle,
  Result,
  Slots,
  Terminal,
  TrialProps,
} from './lesson'

function SaveButton({ busy, disabled, label }: { busy: boolean; disabled?: boolean; label: string }) {
  return (
    <button type="submit" className="primary" disabled={busy || disabled}>
      {busy ? 'Saving…' : label}
      <ArrowRight size={16} />
    </button>
  )
}

export function Explore({
  session,
  busy,
  save,
  selected,
  onSelect,
  moving,
}: TrialProps & { selected: Part; onSelect: (part: Part) => void; moving: boolean }) {
  const prior = session.progress.latest.explore?.inputs
  const [principle, setPrinciple] = useState<Principle | ''>(
    prior?.module === 'explore' ? prior.principle : '',
  )
  return (
    <>
      <section className="panel specimen-sheet">
        <Simulation kind="explore" selected={selected} onSelect={onSelect} moving={moving} />
        <div className="component-index">
          <div className="panel-label">Component index</div>
          <div className="segments" role="group" aria-label="Motor components">
            {partIds.map((p) => (
              <button key={p} type="button" aria-pressed={p === selected} onClick={() => onSelect(p)}>
                {parts[p].name}
              </button>
            ))}
          </div>
        </div>
        <p key={selected} className="part-detail" aria-live="polite">
          {parts[selected].detail}
        </p>
        <PhotoExplorer enabled={session.gemini} />
      </section>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault()
          if (principle) save({ module: 'explore', principle })
        }}
      >
        <fieldset>
          <legend>What makes the armature turn?</legend>
          <div className="choices">
            {(['electromagnetism', 'gravity', 'thermal expansion'] as const).map((value) => (
              <label key={value}>
                <input
                  name="principle"
                  type="radio"
                  checked={principle === value}
                  onChange={() => setPrinciple(value)}
                />
                {value[0].toUpperCase() + value.slice(1)}
              </label>
            ))}
          </div>
        </fieldset>
        <SaveButton busy={busy} disabled={!principle} label="Record observation" />
      </form>
    </>
  )
}

const startingCircuit: Circuit = {
  module: 'lab',
  volts: 5,
  ohms: 330,
  links: [true, true, false],
  forward: true,
}

export function Lab({ session, busy, save }: TrialProps) {
  const prior = session.progress.latest.lab?.inputs
  const [circuit, setCircuit] = useState<Circuit>(prior?.module === 'lab' ? prior : startingCircuit)
  const { data: preview, error, retry } = usePreview<Result>('lab/preview', circuit)
  const [measuring, setMeasuring] = useState(false)
  const [activeProbe, setActiveProbe] = useState<keyof ProbePair>('red')
  const [probes, setProbes] = useState<ProbePair>({ red: 'positive', black: 'negative' })
  const meterInputs = useMemo(
    () => (measuring ? { circuit, ...probes } : null),
    [measuring, circuit, probes],
  )
  const meter = usePreview<{ volts: number | null }>('lab/voltmeter', meterInputs)
  function contact(point: Terminal) {
    setProbes((p) => ({ ...p, [activeProbe]: point }))
    setActiveProbe(activeProbe === 'red' ? 'black' : 'red')
  }
  function toggleWire(i: number) {
    const links: Circuit['links'] = [...circuit.links]
    links[i] = !links[i]
    setCircuit({ ...circuit, links })
  }
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault()
        save(circuit)
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="panel-label">Virtual electronics bench</div>
        <span className="tag">Series circuit</span>
      </div>
      <div className="segments" aria-label="Bench tool">
        <button type="button" aria-pressed={!measuring} onClick={() => setMeasuring(false)}>
          Wire circuit
        </button>
        <button type="button" aria-pressed={measuring} onClick={() => setMeasuring(true)}>
          Use voltmeter
        </button>
      </div>
      <Simulation
        kind="lab"
        circuit={circuit}
        current={parseFloat(preview?.readings.Current ?? '0')}
        onWire={toggleWire}
        onFlip={() => setCircuit({ ...circuit, forward: !circuit.forward })}
        probes={measuring ? probes : null}
        onContact={contact}
      />
      {measuring && (
        <section className="voltmeter-panel" aria-label="DC voltmeter">
          <div className="meter-display">
            <small>DC VOLTS · V⎓</small>
            <strong data-reading="voltmeter">
              {!meter.data
                ? '—'
                : meter.data.volts === null
                  ? 'Floating'
                  : `${meter.data.volts.toFixed(2)} V`}
            </strong>
            <small>
              {meter.data?.volts === null
                ? 'No defined voltage difference between these isolated nodes.'
                : 'Red probe minus black probe'}
            </small>
          </div>
          <div className="probe-pair">
            {(['red', 'black'] as const).map((probe) => (
              <div key={probe}>
                <button
                  type="button"
                  aria-pressed={activeProbe === probe}
                  onClick={() => setActiveProbe(probe)}
                >
                  {probe === 'red' ? 'Red · V' : 'Black · COM'}
                </button>
                <select
                  aria-label={`${probe} probe terminal`}
                  value={probes[probe]}
                  onChange={(e) => setProbes((p) => ({ ...p, [probe]: e.target.value as Terminal }))}
                >
                  {Object.entries(terminals).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setProbes(({ red, black }) => ({ red: black, black: red }))}
            >
              Swap probes
            </button>
          </div>
          {meter.error && (
            <p role="alert">
              {meter.error}{' '}
              <button type="button" onClick={meter.retry}>
                Retry meter
              </button>
            </p>
          )}
        </section>
      )}
      <div className="meter" aria-live="polite">
        <div>
          <small>AMMETER</small>
          <strong>{preview?.readings.Current ?? '— mA'}</strong>
        </div>
        <p>{preview?.detail ?? (error ? 'Meter unavailable.' : 'Reading circuit…')}</p>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}{' '}
          <button type="button" className="text-button" onClick={retry}>
            Retry meter
          </button>
        </p>
      )}
      <fieldset>
        <legend>Wire the loop</legend>
        <div className="choices compact">
          {['Supply to resistor', 'Resistor to LED', 'Return wire'].map((label, i) => (
            <label key={label}>
              <input type="checkbox" checked={circuit.links[i]} onChange={() => toggleWire(i)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="control-grid">
        <label>
          Supply voltage <output>{circuit.volts} V</output>
          <input
            type="range"
            min="0"
            max="12"
            step="0.5"
            value={circuit.volts}
            onChange={(e) => setCircuit({ ...circuit, volts: +e.target.value })}
          />
        </label>
        <label>
          Resistance
          <select
            value={circuit.ohms}
            onChange={(e) => setCircuit({ ...circuit, ohms: +e.target.value })}
          >
            {[100, 220, 330, 470, 680, 1000].map((v) => (
              <option key={v} value={v}>
                {v} Ω
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="inline-choice">
        <input
          type="checkbox"
          checked={circuit.forward}
          onChange={(e) => setCircuit({ ...circuit, forward: e.target.checked })}
        />
        LED faces forward
      </label>
      <p className="small-note">
        Ideal wires and supply; fixed 2 V LED drop. A successful trial provides the reference voltage for
        What If?.
      </p>
      <SaveButton busy={busy} label="Save circuit trial" />
    </form>
  )
}

export function Construct({ session, busy, save }: TrialProps) {
  const prior = session.progress.latest.construct?.inputs
  const [slots, setSlots] = useState<Slots>(
    prior?.module === 'construct' ? prior.slots : [null, null, null],
  )
  const [angle, setAngle] = useState<0 | 90>(prior?.module === 'construct' ? prior.shaft_angle : 90)
  const [held, setHeld] = useState<Part | null>(null)
  const [showFit, setShowFit] = useState(false)
  const verified = session.progress.latest.construct
  const tested =
    verified?.inputs.module === 'construct' &&
    verified.result.passed &&
    verified.inputs.shaft_angle === angle &&
    verified.inputs.slots.every((p, i) => p === slots[i])
  function place(part: Part, station: number) {
    const updated = slots.map((p) => (p === part ? null : p)) as Slots
    updated[station] = part
    setSlots(updated)
    setHeld(null)
    setShowFit(false)
  }
  function remove(part: Part) {
    setSlots((current) => current.map((p) => (p === part ? null : p)) as Slots)
    setShowFit(false)
    setHeld(null)
  }
  function rotate() {
    setShowFit(false)
    setAngle((current) => (current === 0 ? 90 : 0))
  }
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault()
        setShowFit(true)
        save({ module: 'construct', slots, shaft_angle: angle })
      }}
    >
      <div className="panel-label">Virtual assembly bench</div>
      <h2>Three parts. One shaft axis.</h2>
      <Simulation
        kind="construct"
        slots={slots}
        angle={angle}
        held={held}
        onSelect={setHeld}
        onPlace={place}
        onRemove={remove}
        onRotate={rotate}
        running={Boolean(showFit && tested)}
        testVolts={
          session.progress.completed.lab?.inputs.module === 'lab'
            ? session.progress.completed.lab.inputs.volts
            : 6
        }
        onStop={() => setShowFit(false)}
      />
      <p className="small-note">
        Seat the components, align the shaft, then test your assembly. You can also place or remove parts
        with the controls below.
      </p>
      <div className="tray">
        {partIds.map((p) => (
          <button
            key={p}
            type="button"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', p)
              setHeld(p)
            }}
            aria-pressed={held === p}
            onClick={() => setHeld(p)}
          >
            <GripVertical size={15} />
            {parts[p].name}
          </button>
        ))}
      </div>
      <div className="assembly-stations">
        {stations.map((name, i) => (
          <div
            key={name}
            className="station"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const p = e.dataTransfer.getData('text/plain') as Part
              if (partIds.includes(p)) place(p, i)
            }}
          >
            <button
              type="button"
              className="station-target"
              aria-label={`Place component in ${name}`}
              disabled={!held}
              onClick={() => held && place(held, i)}
            >
              <small>
                0{i + 1} / {name}
              </small>
              <b>{slots[i] ? parts[slots[i]!].name : 'Empty station'}</b>
            </button>
            {slots[i] && (
              <button
                className="remove-part"
                type="button"
                aria-label={`Clear ${name}`}
                onClick={() => remove(slots[i]!)}
              >
                <X size={13} />
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="align-control">
        <span>
          Shaft alignment <strong>{angle}°</strong>
        </span>
        <button className="secondary" type="button" onClick={rotate}>
          <RotateCw size={15} />
          Rotate armature
        </button>
      </div>
      <SaveButton busy={busy} label="Test assembly" />
    </form>
  )
}

export function WhatIf({ session, busy, save }: TrialProps) {
  const prior = session.progress.latest['what-if']?.inputs
  const savedLab = session.progress.completed.lab
  const baseline = savedLab?.inputs.module === 'lab' ? savedLab.inputs.volts : 6
  const initial = prior?.module === 'what-if' ? prior : null
  const [model, setModel] = useState<Prediction['model']>(initial?.model ?? 'motor')
  const [setting, setSetting] = useState(initial?.setting ?? (baseline === 9 ? 8 : 9))
  const [direction, setDirection] = useState<Direction | ''>('')
  const [load, setLoad] = useState(initial?.load_mnm ?? 10)
  const motor = model === 'motor'
  const reference = motor ? baseline : 20
  const inputs = useMemo(
    () => ({ model, setting, ...(model === 'motor' ? { load_mnm: load } : {}) }),
    [model, setting, load],
  )
  const preview = usePreview<ModelPreview>('what-if/preview', inputs)
  function adjust(step: -1 | 1) {
    setSetting((current) =>
      Math.min(motor ? 12 : 80, Math.max(motor ? 0 : 5, current + step * (motor ? 0.5 : 1))),
    )
  }
  function switchModel(value: Prediction['model']) {
    setModel(value)
    setDirection('')
    setSetting(value === 'motor' ? (baseline === 9 ? 8 : 9) : 40)
  }
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault()
        if (direction)
          save({
            module: 'what-if',
            model,
            setting,
            ...(motor ? { load_mnm: load } : {}),
            prediction: direction,
            lab_run: motor ? (savedLab?.id ?? null) : null,
          })
      }}
    >
      <div className="panel-label">Simulation bench</div>
      <h2>Choose a model</h2>
      <div className="segments">
        <button type="button" aria-pressed={motor} onClick={() => switchModel('motor')}>
          Motor speed
        </button>
        <button type="button" aria-pressed={!motor} onClick={() => switchModel('resistor')}>
          Ohm’s law
        </button>
      </div>
      <Simulation
        kind="what-if"
        model={model}
        setting={setting}
        value={preview.data?.value ?? null}
        drive={preview.data?.drive}
        load={load}
        onLoad={setLoad}
        onAdjust={adjust}
      />
      {preview.error && (
        <p className="error" role="alert">
          {preview.error}{' '}
          <button type="button" className="text-button" onClick={preview.retry}>
            Retry model
          </button>
        </p>
      )}
      <div className="reference-readout">
        <small>{motor && savedLab ? 'REFERENCE FROM YOUR LAB' : 'REFERENCE TRIAL'}</small>
        <strong>
          {reference} {motor ? 'V' : 'Ω'}
        </strong>
        <p>
          {motor
            ? `Reference and trial use ${load} mN·m shaft load. Predict the final powered speed after the shaft settles.`
            : 'Ideal resistor connected to a fixed 12 V supply.'}
        </p>
      </div>
      <label className="range-control">
        {motor ? 'Trial supply voltage' : 'Trial resistance'}
        <output>
          {setting} {motor ? 'V' : 'Ω'}
        </output>
        <input
          type="range"
          min={motor ? 0 : 5}
          max={motor ? 12 : 80}
          step={motor ? 0.5 : 1}
          value={setting}
          onChange={(e) => setSetting(+e.target.value)}
        />
      </label>
      <fieldset>
        <legend>Compared to the reference, will {motor ? 'shaft speed' : 'current'}…</legend>
        <div className="choices compact">
          {(['rise', 'fall', 'same'] as const).map((v) => (
            <label key={v}>
              <input
                name="prediction"
                type="radio"
                checked={direction === v}
                onChange={() => setDirection(v)}
              />
              {v === 'same' ? 'Stay the same' : v === 'rise' ? 'Rise' : 'Fall'}
            </label>
          ))}
        </div>
      </fieldset>
      <SaveButton busy={busy} disabled={!direction} label="Run prediction" />
    </form>
  )
}

export function Investigate({ session, busy, save }: TrialProps) {
  const prior = session.progress.latest.investigate?.inputs
  const initial = prior?.module === 'investigate' ? prior : null
  const [cited, setCited] = useState<EvidenceId[]>(initial?.evidence ?? [])
  const [cause, setCause] = useState<Diagnosis['cause'] | ''>(initial?.cause ?? '')
  const [probed, setProbed] = useState<EvidenceId[]>(initial?.evidence ?? [])
  const [isolated, setIsolated] = useState(false)
  const [active, setActive] = useState<EvidenceId | null>(null)
  const [notice, setNotice] = useState('')
  const reading = session.evidence.find((item) => item.id === active)
  function probe(id: EvidenceId) {
    const continuity = id === 'lead-a' || id === 'lead-b'
    if (continuity !== isolated) {
      setActive(null)
      setNotice(
        continuity
          ? 'Isolate the power before probing lead continuity.'
          : 'Switch the supply on to take a live reading.',
      )
      return
    }
    setActive(id)
    setNotice('')
    setProbed((previous) => (previous.includes(id) ? previous : [...previous, id]))
  }
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault()
        if (cause) save({ module: 'investigate', cause, evidence: cited })
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="panel-label">Incident file / M-01</div>
        <span className="tag">Simulated evidence</span>
      </div>
      <h2>Probe the stalled motor</h2>
      <div className="segments" aria-label="Diagnostic power mode">
        {[false, true].map((off) => (
          <button
            type="button"
            key={String(off)}
            aria-pressed={isolated === off}
            onClick={() => {
              setIsolated(off)
              setActive(null)
              setNotice('')
            }}
          >
            {off ? 'Isolate power' : 'Supply on'}
          </button>
        ))}
      </div>
      <Simulation
        kind="investigate"
        isolated={isolated}
        active={active}
        reading={reading?.reading ?? ''}
        onProbe={probe}
      />
      <div className="probe-controls" aria-label="Test points">
        {session.evidence.map((e) => (
          <button className="secondary" type="button" key={e.id} onClick={() => probe(e.id)}>
            Probe {e.name.toLowerCase()}
          </button>
        ))}
      </div>
      <p className="probe-status" role="status">
        {notice ||
          (reading
            ? `${reading.name}: ${reading.reading}. ${reading.note}`
            : 'Choose a point on the bench to measure it.')}
      </p>
      <fieldset>
        <legend>Cite the evidence for your diagnosis</legend>
        <div className="evidence-list">
          {session.evidence.map((e) => (
            <label key={e.id}>
              <input
                type="checkbox"
                disabled={!probed.includes(e.id)}
                checked={cited.includes(e.id)}
                onChange={(ev) =>
                  setCited(ev.target.checked ? [...cited, e.id] : cited.filter((id) => id !== e.id))
                }
              />
              <span>
                <b>{e.name}</b>
                <small>{e.note}</small>
              </span>
              <strong>{probed.includes(e.id) ? e.reading : 'Not measured'}</strong>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        Most likely root cause
        <select value={cause} onChange={(e) => setCause(e.target.value as Diagnosis['cause'])}>
          <option value="">Select a diagnosis</option>
          <option value="dead-supply">Dead supply</option>
          <option value="lead-a-open">Open connection in lead A</option>
          <option value="jammed-shaft">Jammed shaft</option>
        </select>
      </label>
      <SaveButton busy={busy} disabled={!cause} label="Submit diagnosis" />
    </form>
  )
}
