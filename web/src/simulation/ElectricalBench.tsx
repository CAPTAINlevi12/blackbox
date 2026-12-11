import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CatmullRomCurve3, Group, Vector3 } from 'three'
import { Axle, Block, Cable, Tag, type XYZ } from './Geometry'
import { Motor } from './Motor'
import { pick } from './Stage'
import type { EvidenceId } from '../lesson'
import type { SimulationProps } from './types'

const leads: XYZ[][] = [
  [
    [-1.85, 0.78, -0.41],
    [-1.76, 0.94, -0.98],
    [-1.3, 0.75, -1.19],
    [-0.85, 0.55, -1.0],
  ],
  [
    [0.85, 0.55, -1.0],
    [1.46, 0.69, -1.06],
    [1.81, 0.6, -0.66],
    [1.76, 0.3, 0.02],
  ],
  [
    [2.27, 0.3, 0.02],
    [2.61, 0.5, 0.77],
    [1.8, 0.38, 1.29],
    [-1.39, 0.36, 1.29],
    [-2.33, 0.78, 0.39],
  ],
]
const leadLabels: XYZ[] = [
  [-1.62, 1.28, -1.06],
  [1.48, 1.04, -1.18],
  [0, 0.63, 1.4],
]
const leadColors = ['#e67960', '#edbc66', '#6ab4d1']
const resistorLoop: XYZ[][] = [
  leads[0],
  [
    [0.85, 0.55, -1],
    [2.25, 0.56, -1.03],
    [2.3, 0.65, 0.1],
  ],
  [
    [2.27, 0.28, 0.5],
    [2.49, 0.46, 0.98],
    [1.49, 0.33, 1.4],
    [-1.48, 0.36, 1.39],
    [-2.33, 0.78, 0.39],
  ],
]

function BenchPlate() {
  return (
    <>
      <Block size={[6.95, 0.16, 4.05]} at={[0, 0.04, 0]} color="#294758" />
      {[-3.27, 3.27].flatMap((x) =>
        [-1.81, 1.81].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.13, z]}>
            <cylinderGeometry args={[0.067, 0.067, 0.04, 8]} />
            <meshStandardMaterial color="#91a5ad" metalness={0.7} />
          </mesh>
        )),
      )}
    </>
  )
}

function Supply({ volts, off = false }: { volts: number; off?: boolean }) {
  return (
    <group>
      <Block size={[1.4, 0.7, 1.0]} at={[-2.1, 0.48, 0]} color="#536773" />
      <Block size={[1.13, 0.47, 0.04]} at={[-2.1, 0.48, 0.52]} color="#172930" />
      {[
        [-1.85, -0.41, '#c45844'],
        [-2.33, 0.39, '#283945'],
      ].map(([x, z, color]) => (
        <mesh key={String(x)} position={[Number(x), 0.84, Number(z)]}>
          <cylinderGeometry args={[0.1, 0.11, 0.15, 18]} />
          <meshStandardMaterial color={String(color)} />
        </mesh>
      ))}
      <Tag
        text={off ? 'ISOLATED' : `${volts} V  DC`}
        at={[-2.24, 1.14, 0.13]}
        width={1.3}
        color={off ? '#efbf83' : '#adf5cb'}
      />
    </group>
  )
}

function Resistor({ ohms }: { ohms: number }) {
  return (
    <group position={[0, 0.55, -1]}>
      <Axle radius={0.044} length={1.78} color="#c9d3d6" />
      <Axle radius={0.226} length={1.08} color="#caa778" metal={0.12} />
      <Tag text={`${ohms} Ω`} at={[0, 0.58, 0]} width={0.9} />
      {[-0.43, 0.43].map((x) => (
        <Axle key={x} x={x} radius={0.236} length={0.1} color="#aebcc5" />
      ))}
    </group>
  )
}

function Jumper({
  points,
  index,
  connected,
  current,
  label,
  onToggle,
}: {
  points: XYZ[]
  index: number
  connected: boolean
  current: number
  label?: string
  onToggle?: () => void
}) {
  const particles = useRef<Group>(null)
  const phase = useRef(0)
  const path = useMemo(() => {
    const coords = points.map((p) => new Vector3(...p))
    if (!connected) coords[coords.length - 1].add(new Vector3(-0.1, 0.51, 0.22))
    return new CatmullRomCurve3(coords)
  }, [points, connected])
  useFrame((state, dt) => {
    if (!particles.current || current <= 0 || !connected) return
    phase.current = (phase.current + Math.min(dt, 0.08) * Math.min(1.4, 0.16 + current / 80)) % 1
    const markers = particles.current.children
    markers.forEach((m, i) => path.getPointAt((phase.current + i / markers.length) % 1, m.position))
    state.invalidate()
  })
  const tip = path.points[path.points.length - 1]
  return (
    <group onClick={onToggle ? (e) => pick(e, onToggle) : undefined}>
      <mesh>
        <tubeGeometry args={[path, 36, 0.066, 8, false]} />
        <meshStandardMaterial color={leadColors[index]} roughness={0.48} />
      </mesh>
      <mesh position={tip}>
        <sphereGeometry args={[0.098, 14, 10]} />
        <meshStandardMaterial color="#c9cbd0" metalness={0.68} />
      </mesh>
      {label && (
        <Tag
          text={`${label} · ${connected ? 'in' : 'open'}`}
          at={leadLabels[index]}
          width={1.2}
          color={connected ? '#c1ead8' : '#ffcf82'}
        />
      )}
      {current > 0 && connected && (
        <group ref={particles}>
          {[0, 1, 2].map((i) => (
            <mesh key={i}>
              <sphereGeometry args={[0.08, 9, 6]} />
              <meshBasicMaterial color="#b5ffdf" />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}

function LED({ forward, current, flip }: { forward: boolean; current: number; flip: () => void }) {
  const lit = current > 0
  return (
    <group position={[2.015, 0, 0.02]} onClick={(e) => pick(e, flip)}>
      <Block size={[0.98, 0.14, 0.67]} at={[0, 0.21, 0]} color="#233b49" />
      <group rotation-y={forward ? 0 : Math.PI}>
        {[-0.255, 0.255].map((x) => (
          <mesh position={[x, 0.53, 0]} key={x}>
            <cylinderGeometry args={[0.042, 0.042, 0.58, 12]} />
            <meshStandardMaterial color="#bec9cc" metalness={0.7} />
          </mesh>
        ))}
        <mesh position-y={0.91}>
          <capsuleGeometry args={[0.34, 0.3, 8, 22]} />
          <meshStandardMaterial
            color={lit ? '#99ffbd' : '#51796c'}
            emissive="#59f78c"
            emissiveIntensity={lit ? Math.min(1.85, 0.45 + current / 20) : 0}
            roughness={0.19}
          />
        </mesh>
        <Block size={[0.065, 0.2, 0.11]} at={[0.31, 0.7, 0.12]} color="#152b28" />
      </group>
      <Tag text={forward ? '+  LED  −' : '−  LED  +'} at={[0, 1.61, 0]} width={1.12} />
    </group>
  )
}

export function LabBench(props: Extract<SimulationProps, { kind: 'lab' }>) {
  return (
    <>
      <BenchPlate />
      <Supply volts={props.circuit.volts} />
      <Resistor ohms={props.circuit.ohms} />
      <LED forward={props.circuit.forward} current={props.current} flip={props.onFlip} />
      {leads.map((points, i) => (
        <Jumper
          key={i}
          points={points}
          index={i}
          label={['A', 'B', 'Return'][i]}
          connected={props.circuit.links[i]}
          current={props.current}
          onToggle={() => props.onWire(i)}
        />
      ))}
    </>
  )
}

export function ResistorBench({ ohms, current }: { ohms: number; current: number }) {
  return (
    <>
      <BenchPlate />
      <Supply volts={12} />
      <Resistor ohms={ohms} />
      <Block size={[1.05, 0.56, 0.87]} at={[2.2, 0.43, 0.28]} color="#92916b" />
      <Tag
        text={current < 0 ? '… mA' : `${current.toFixed(0)} mA`}
        at={[2.2, 0.98, 0.31]}
        width={1.3}
        color="#a5ffd6"
      />
      {resistorLoop.map((points, i) => (
        <Jumper key={i} points={points} index={i} connected current={current / 35} />
      ))}
    </>
  )
}

export function Dial({
  setting,
  unit,
  adjust,
}: {
  setting: number
  unit: string
  adjust: (step: -1 | 1) => void
}) {
  return (
    <group position={[0, 0, 1.48]}>
      <Block size={[2.75, 0.22, 0.62]} at={[0, 0.22, 0]} color="#394d60" />
      <Tag text={`${setting} ${unit}`} at={[0, 0.53, 0.04]} width={0.96} />
      {([-1, 1] as const).map((step) => (
        <group key={step} position={[step * 1.02, 0.36, 0]} onClick={(e) => pick(e, () => adjust(step))}>
          <mesh>
            <cylinderGeometry args={[0.22, 0.23, 0.15, 24]} />
            <meshStandardMaterial color="#49848e" />
          </mesh>
          <Tag text={step > 0 ? '+' : '−'} at={[0, 0.21, 0.04]} width={0.65} />
        </group>
      ))}
    </group>
  )
}

const testPoints: { id: EvidenceId; label: string; at: XYZ }[] = [
  { id: 'supply', label: 'V · Supply', at: [-2.15, 1.02, 0.76] },
  { id: 'current', label: 'I · Current', at: [2.33, 0.65, 1.13] },
  { id: 'lead-a', label: 'A · Lead', at: [-1.02, 0.4, -1.17] },
  { id: 'lead-b', label: 'B · Lead', at: [-0.5, 0.4, 1.21] },
]
export function FaultBench(props: Extract<SimulationProps, { kind: 'investigate' }>) {
  return (
    <>
      <BenchPlate />
      <Supply volts={12} off={props.isolated} />
      <group position={[0.86, 0.9, -0.29]} scale={0.79}>
        <Motor />
      </group>
      <Cable
        points={[
          [-1.85, props.isolated ? 1.27 : 0.84, -0.41],
          [-1.64, 0.52, -1.18],
          [-1.02, 0.39, -1.18],
          [-0.52, 0.5, -0.94],
          [-0.35, 1.24, -0.3],
        ]}
        color="#d77a61"
      />
      <Cable
        points={[
          [-2.33, props.isolated ? 1.25 : 0.84, 0.39],
          [-1.73, 0.5, 1.2],
          [-0.5, 0.4, 1.21],
          [-0.18, 0.48, 0.63],
          [-0.35, 0.58, -0.28],
        ]}
        color="#6aa6ce"
      />
      <Block size={[0.99, 0.34, 0.6]} at={[2.39, 0.29, 1.16]} color="#c1a669" />
      {testPoints.map((p) => (
        <group key={p.id} position={p.at} onClick={(e) => pick(e, () => props.onProbe(p.id))}>
          <mesh rotation-x={-Math.PI / 2}>
            <torusGeometry args={[0.16, 0.048, 9, 24]} />
            <meshStandardMaterial color={props.active === p.id ? '#86f7bd' : '#e7b778'} />
          </mesh>
          <Tag
            text={p.label}
            at={[0, 0.25, 0.12]}
            width={1.13}
            color={props.active === p.id ? '#9effca' : '#ffdda2'}
          />
        </group>
      ))}
      <Tag text={props.reading || 'METER  /  —'} at={[2.3, 1.46, 0.93]} width={1.66} color="#b5f3c8" />
    </>
  )
}
