import { useMemo, useState } from 'react'
import { Pause, Play, RotateCw, UnfoldHorizontal } from 'lucide-react'
import AssemblyBench from './AssemblyBench'
import { Dial, FaultBench, LabBench, ResistorBench } from './ElectricalBench'
import { MotorStand } from './Motor'
import DriveBench from './DriveBench'
import { usePreview } from '../usePreview'
import Stage from './Stage'
import { parts, type SimulationProps, type ModelPreview } from './types'
import { BulbScene, SolarScene } from './EnergyScenes'
import { SwingStage, GearStage, LiftStage } from './MechanicsScenes'

function FittedMotor({ initialVolts, exit }: { initialVolts: number; exit: () => void }) {
  const [volts, setVolts] = useState(initialVolts)
  const [load, setLoad] = useState(10)
  const inputs = useMemo(() => ({ model: 'motor', setting: volts, load_mnm: load }), [volts, load])
  const { data, error, retry } = usePreview<ModelPreview>('what-if/preview', inputs)
  return (
    <>
      <DriveBench
        volts={volts}
        load={load}
        drive={data?.drive}
        onAdjust={(step) => setVolts((v) => Math.min(12, Math.max(0, v + 0.5 * step)))}
        onLoad={setLoad}
        onExit={exit}
      />
      {error && (
        <p role="alert" className="error">
          {error}{' '}
          <button type="button" className="text-button" onClick={retry}>
            Retry motor model
          </button>
        </p>
      )}
    </>
  )
}

function Specimen({ selected, onSelect, moving }: Extract<SimulationProps, { kind: 'explore' }>) {
  const [separation, setSeparation] = useState(1.14)
  const [easeMove, setEaseMove] = useState(false)
  const exploded = separation > 0
  const [handAngle, setHandAngle] = useState(0)
  const [spinning, setSpinning] = useState(false)
  return (
    <Stage
      title="3D · Motor cutaway"
      hint={`Selected: ${parts[selected].name}. Tap a component to inspect it.`}
      tools={
        <div className="specimen-console">
          <div className="specimen-buttons">
            <button
              type="button"
              aria-pressed={exploded}
              onClick={() => {
                setEaseMove(true)
                setSeparation(exploded ? 0 : 1.14)
              }}
            >
              <UnfoldHorizontal size={15} />
              {exploded ? 'Bring parts together' : 'Explode motor'}
            </button>
            <button type="button" aria-pressed={spinning} onClick={() => setSpinning(!spinning)}>
              {spinning ? <Pause size={14} /> : <Play size={14} />}{' '}
              {spinning ? 'Pause rotor' : 'Turn rotor'}
            </button>
          </div>
          <div className="specimen-sliders">
            <label>
              Part separation <output>{Math.round((separation / 1.14) * 100)}%</output>
              <input
                aria-label="Part separation"
                type="range"
                min={0}
                max={1.14}
                step={0.01}
                value={separation}
                onChange={(e) => {
                  setEaseMove(false)
                  setSeparation(+e.target.value)
                }}
              />
            </label>
            <label>
              Turn shaft by hand
              <input
                aria-label="Turn shaft by hand"
                type="range"
                min={0}
                max={360}
                value={handAngle}
                onChange={(e) => {
                  setSpinning(false)
                  setHandAngle(+e.target.value)
                }}
              />
            </label>
          </div>
        </div>
      }
    >
      <MotorStand
        speed={spinning ? 2.5 : 0}
        separation={separation}
        easeSeparation={moving && easeMove}
        handAngle={(handAngle * Math.PI) / 180}
        selected={selected}
        onSelect={onSelect}
      />
    </Stage>
  )
}

export default function Scenes(props: SimulationProps) {
  if (props.kind === 'pendulum') return <SwingStage {...props} />
  if (props.kind === 'gears') return <GearStage {...props} />
  if (props.kind === 'hydraulics') return <LiftStage {...props} />
  if (props.kind === 'bulb')
    return (
      <Stage
        title="3D · Filament lamp"
        view="bulb"
        hint="Tap the rocker to start the other switching experiment. Lift the glass to inspect the coiled filament."
      >
        <BulbScene {...props} />
      </Stage>
    )
  if (props.kind === 'solar')
    return (
      <Stage
        title="3D · Photovoltaic bench"
        view="solar"
        hint="Drag the orange handle up or down to tilt the panel. Tap the sun to aim the panel straight into the beam."
      >
        <SolarScene {...props} />
      </Stage>
    )
  if (props.kind === 'explore') return <Specimen {...props} />
  if (props.kind === 'construct') {
    if (props.running) return <FittedMotor initialVolts={props.testVolts} exit={props.onStop} />
    return (
      <Stage
        title="3D · Assembly bench"
        view="assembly"
        hint="Drag a part onto a numbered pad, or tap a part and then a pad. Return it to the front tray to remove it."
        tools={
          <>
            <span>
              {props.held ? `Holding: ${parts[props.held].name}` : 'Front: parts tray · Back: stations'}
            </span>
            <button type="button" onClick={props.onRotate}>
              <RotateCw size={14} /> Shaft: {props.angle}°
            </button>
          </>
        }
      >
        <AssemblyBench {...props} />
      </Stage>
    )
  }
  if (props.kind === 'lab')
    return (
      <Stage
        title="3D · Electronics bench"
        view="circuit"
        hint={
          props.probes
            ? 'Tap a terminal to move the active probe. The meter reads red relative to black.'
            : 'Tap a lead to connect or unplug it. Tap the LED to reverse it.'
        }
      >
        <LabBench {...props} />
      </Stage>
    )
  if (props.kind === 'investigate')
    return (
      <Stage
        title="3D · Diagnostic bench"
        view="circuit"
        hint="Tap a labelled test point to take a measurement. Isolate the power before testing lead continuity."
      >
        <FaultBench {...props} />
      </Stage>
    )

  if (props.model === 'motor')
    return (
      <DriveBench
        volts={props.setting}
        load={props.load}
        drive={props.drive}
        onAdjust={props.onAdjust}
        onLoad={props.onLoad}
      />
    )
  return (
    <Stage
      title="3D · Resistor bench"
      view="circuit"
      hint={'Tap − or + to change resistance at a fixed 12 V. Compare the current at 20 Ω and 40 Ω.'}
      tools={
        <>
          <span>{props.value === null ? 'Waiting for model…' : `${props.value.toFixed(1)} mA`}</span>
          <button type="button" disabled={props.setting <= 5} onClick={() => props.onAdjust(-1)}>
            − 1 Ω
          </button>
          <button type="button" disabled={props.setting >= 80} onClick={() => props.onAdjust(1)}>
            + 1 Ω
          </button>
        </>
      }
    >
      <ResistorBench ohms={props.setting} current={props.value ?? -1} />
      <Dial setting={props.setting} unit="Ω" adjust={props.onAdjust} />
    </Stage>
  )
}
