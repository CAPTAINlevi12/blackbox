import { useState } from 'react'
import { Pause, Play, RotateCw, UnfoldHorizontal } from 'lucide-react'
import AssemblyBench from './AssemblyBench'
import { Dial, FaultBench, LabBench, ResistorBench } from './ElectricalBench'
import { Block } from './Geometry'
import { Motor } from './Motor'
import Stage from './Stage'
import { parts, type SimulationProps } from './types'
import type { Part } from '../lesson'

function MotorStand({ speed, separation = 0, selected, onSelect }: Parameters<typeof Motor>[0]) {
  return (
    <>
      <Block at={[0, 0.09, 0]} size={[3.0, 0.22, 1.67]} color="#344c58" />
      <group position={[0, 1.06, 0]}>
        <Motor speed={speed} separation={separation} selected={selected} onSelect={onSelect} />
      </group>
    </>
  )
}

function Specimen(props: Extract<SimulationProps, { kind: 'explore' | 'overview' }>) {
  const [localPart, setLocalPart] = useState<Part>('housing')
  const [exploded, setExploded] = useState(props.kind === 'explore')
  const [spinning, setSpinning] = useState(false)
  const selected = props.kind === 'explore' ? props.selected : localPart
  const select = props.kind === 'explore' ? props.onSelect : setLocalPart
  return (
    <Stage
      title="3D · Motor cutaway"
      hint={`Selected: ${parts[selected].name}. Tap a component to inspect it.`}
      tools={
        <>
          <button type="button" aria-pressed={exploded} onClick={() => setExploded(!exploded)}>
            <UnfoldHorizontal size={15} />
            {exploded ? 'Bring parts together' : 'Explode motor'}
          </button>
          <button type="button" aria-pressed={spinning} onClick={() => setSpinning(!spinning)}>
            {spinning ? <Pause size={14} /> : <Play size={14} />}{' '}
            {spinning ? 'Pause rotor' : 'Turn rotor'}
          </button>
        </>
      }
    >
      <MotorStand
        speed={spinning ? 2.5 : 0}
        separation={exploded ? 1.14 : 0}
        selected={selected}
        onSelect={select}
      />
    </Stage>
  )
}

export default function Scenes(props: SimulationProps) {
  if (props.kind === 'overview' || props.kind === 'explore') return <Specimen {...props} />
  if (props.kind === 'construct') {
    return (
      <Stage
        title={props.running ? '3D · Assembled motor' : '3D · Assembly bench'}
        view={props.running ? 'motor' : 'assembly'}
        hint={
          props.running
            ? 'Fit test passed. The shaft and windings turn together.'
            : 'Drag a part onto a numbered pad, or tap a part and then a pad. Drop a fitted part back on the front tray to remove it.'
        }
        tools={
          props.running ? (
            <button type="button" onClick={props.onStop}>
              <Pause size={14} />
              Stop and edit build
            </button>
          ) : (
            <>
              <span>
                {props.held
                  ? `Holding: ${parts[props.held].name}`
                  : 'Front: parts tray · Back: stations'}
              </span>
              <button type="button" onClick={props.onRotate}>
                <RotateCw size={14} /> Shaft: {props.angle}°
              </button>
            </>
          )
        }
      >
        {props.running ? <MotorStand speed={3.6} /> : <AssemblyBench {...props} />}
      </Stage>
    )
  }
  if (props.kind === 'lab')
    return (
      <Stage
        title="3D · Electronics bench"
        view="circuit"
        hint="Tap a lead or its tag to connect or unplug it. Tap the LED to reverse it. Moving markers show the direction of conventional current."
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

  const motor = props.model === 'motor'
  const [min, max] = motor ? [0, 12] : [5, 80]
  return (
    <Stage
      title={motor ? '3D · Motor dynamometer' : '3D · Resistor bench'}
      view="circuit"
      hint={
        motor
          ? 'Tap the − / + controls to change voltage. Shaft motion is displayed at 1/60 of model speed.'
          : 'Tap the − / + controls to change resistance. Marker motion illustrates current; the meter gives its calculated value.'
      }
      tools={
        <>
          <span>
            {props.value === null
              ? 'Waiting for model…'
              : `${props.value.toFixed(1)} ${motor ? 'rpm' : 'mA'}`}
          </span>
          <button type="button" disabled={props.setting <= min} onClick={() => props.onAdjust(-1)}>
            − {motor ? '0.5 V' : '1 Ω'}
          </button>
          <button type="button" disabled={props.setting >= max} onClick={() => props.onAdjust(1)}>
            + {motor ? '0.5 V' : '1 Ω'}
          </button>
        </>
      }
    >
      {motor ? (
        <group scale={1.23}>
          <MotorStand speed={((props.value ?? 0) * 2 * Math.PI) / 3600} />
        </group>
      ) : (
        <ResistorBench ohms={props.setting} current={props.value ?? -1} />
      )}
      <Dial setting={props.setting} unit={motor ? 'V' : 'Ω'} adjust={props.onAdjust} />
    </Stage>
  )
}
