import { useMemo, useState } from 'react'
import { ArrowRight, GripVertical, RotateCw, X } from 'lucide-react'
import Simulation from './Simulation'
import { partIds, parts, stations } from './simulation/types'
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

export function Explore({ session, busy, save }: TrialProps) {
  const prior = session.progress.latest.explore?.inputs
  const [selected, setSelected] = useState<Part>('housing')
  const [principle, setPrinciple] = useState<Principle | ''>(
    prior?.module === 'explore' ? prior.principle : '',
  )
  return (
    <>
      <section className="panel">
        <div className="panel-label">Reference specimen / DC motor</div>
        <Simulation kind="explore" selected={selected} onSelect={setSelected} />
        <div className="segments" aria-label="Motor components">
          {partIds.map((p) => (
            <button key={p} aria-pressed={p === selected} onClick={() => setSelected(p)}>
              {parts[p].name}
            </button>
          ))}
        </div>
        <p className="part-detail" aria-live="polite">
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
      <Simulation
        kind="lab"
        circuit={circuit}
        current={parseFloat(preview?.readings.Current ?? '0')}
        onWire={toggleWire}
        onFlip={() => setCircuit({ ...circuit, forward: !circuit.forward })}
      />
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
  const motor = model === 'motor'
  const reference = motor ? baseline : 20
  const inputs = useMemo(() => ({ model, setting }), [model, setting])
  const preview = usePreview<{ value: number; unit: string }>('what-if/preview', inputs)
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
            ? 'Fixed-load motor · 0.5 A load current · 2 Ω winding · 0.02 V·s/rad back-EMF constant.'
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
