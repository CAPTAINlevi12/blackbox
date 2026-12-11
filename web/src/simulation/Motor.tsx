import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CatmullRomCurve3, Group, Path, Shape, Vector3 } from 'three'
import { Axle, Block } from './Geometry'
import { pick } from './Stage'
import { partIds } from './types'
import type { Part } from '../lesson'

const TURN = 2 * Math.PI

/** An extruded annular sector leaves the inside face and both section edges visible. */
function Sleeve({
  inner,
  outer,
  length,
  x = 0,
  start = 3.48,
  end = 7.2,
  color,
}: {
  inner: number
  outer: number
  length: number
  x?: number
  start?: number
  end?: number
  color: string
}) {
  const shape = useMemo(() => {
    const section = new Shape()
    section.absarc(0, 0, outer, start, end, false)
    section.lineTo(inner * Math.cos(end), inner * Math.sin(end))
    section.absarc(0, 0, inner, end, start, true)
    section.closePath()
    return section
  }, [inner, outer, start, end])
  const settings = useMemo(() => ({ depth: length, bevelEnabled: false, curveSegments: 26 }), [length])
  return (
    <mesh rotation-y={Math.PI / 2} position-x={x - length / 2} castShadow receiveShadow>
      <extrudeGeometry args={[shape, settings]} />
      <meshStandardMaterial color={color} metalness={0.6} roughness={0.32} />
    </mesh>
  )
}

function Housing({ selected }: { selected: boolean }) {
  return (
    <>
      <Sleeve inner={0.73} outer={0.83} length={1.8} color={selected ? '#79b7bc' : '#698f97'} />
      {[-0.9, 0.9].map((x) => (
        <Sleeve key={x} x={x} inner={0.69} outer={0.86} length={0.09} color="#b6c7cc" />
      ))}
      <Sleeve inner={0.58} outer={0.727} length={1.4} start={-0.53} end={0.64} color="#287b91" />
      <Sleeve
        inner={0.58}
        outer={0.727}
        length={1.4}
        start={Math.PI - 0.53}
        end={Math.PI + 0.64}
        color="#b54f46"
      />
      {[-0.62, 0.62].map((x) => (
        <Block key={x} at={[x, -0.78, 0]} size={[0.23, 0.16, 0.96]} color="#3d6372" />
      ))}
    </>
  )
}

function Armature({ selected }: { selected: boolean }) {
  const winding = useMemo(() => {
    const points = []
    for (let i = 0; i <= 240; i++) {
      const t = i / 240,
        phase = TURN * 10 * t
      const rounded = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.47)
      points.push(
        new Vector3(0.59 * rounded(Math.cos(phase)), 0.245 + t * 0.17, 0.133 * rounded(Math.sin(phase))),
      )
    }
    return new CatmullRomCurve3(points)
  }, [])
  return (
    <>
      <Axle radius={0.105} length={3.27} x={0.17} color="#dce6e9" />
      <Axle radius={0.25} length={1.13} color="#4e6066" />
      {[0, 1, 2].map((pole) => (
        <group key={pole} rotation-x={(pole * TURN) / 3}>
          <Block at={[0, 0.31, 0]} size={[1.12, 0.31, 0.2]} color="#586873" />
          <mesh castShadow receiveShadow>
            <tubeGeometry args={[winding, 240, 0.021, 6, false]} />
            <meshStandardMaterial
              color={selected ? '#ffc181' : '#d9874f'}
              metalness={0.78}
              roughness={0.28}
            />
          </mesh>
          <Block at={[0, 0.458, 0]} size={[1.12, 0.07, 0.3]} color="#789098" />
          {[-0.4, -0.21, 0, 0.21, 0.4].map((x) => (
            <Block key={x} at={[x, 0.495, 0]} size={[0.013, 0.008, 0.29]} color="#394a51" />
          ))}
        </group>
      ))}
      <Axle x={-0.82} radius={0.204} length={0.38} color="#423638" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Sleeve
          key={i}
          inner={0.2}
          outer={0.231}
          x={-0.82}
          length={0.37}
          start={(i * TURN) / 6 + 0.035}
          end={((i + 1) * TURN) / 6 - 0.035}
          color="#dc8f58"
        />
      ))}
      <Block at={[1.5, 0.098, 0]} size={[0.37, 0.022, 0.042]} color="#3f535d" />
    </>
  )
}

function BrushCap({ selected }: { selected: boolean }) {
  return (
    <>
      <Axle radius={0.79} length={0.23} color={selected ? '#8c90bc' : '#54647f'} metal={0.31} />
      <Axle radius={0.33} length={0.12} x={-0.15} color="#3a4958" />
      <Axle radius={0.18} length={0.14} x={-0.17} color="#b4a071" />
      {[-1, 1].map((sign) => (
        <group key={sign}>
          <Block at={[-0.3, sign * 0.46, 0.02]} size={[0.44, 0.07, 0.18]} color="#cca766" metal={0.78} />
          <Block at={[0.2, sign * 0.39, 0.04]} size={[0.34, 0.12, 0.15]} color="#c0a573" />
          <Block at={[0.31, sign * 0.265, 0.04]} size={[0.18, 0.18, 0.15]} color="#34424b" />
          <group position={[-0.13, 0.08, sign * 0.6]}>
            <Axle radius={0.064} length={0.045} color="#b7c6c9" />
          </group>
        </group>
      ))}
    </>
  )
}

export const MotorPart = memo(function MotorPart({
  part,
  selected = false,
}: {
  part: Part
  selected?: boolean
}) {
  if (part === 'housing') return <Housing selected={selected} />
  if (part === 'armature') return <Armature selected={selected} />
  return <BrushCap selected={selected} />
})

const Flywheel = memo(function Flywheel() {
  const face = useMemo(() => {
    const disc = new Shape()
    disc.absarc(0, 0, 0.59, 0, TURN, false)
    for (let i = 0; i < 5; i++) {
      const hole = new Path()
      const angle = (i * TURN) / 5
      hole.absarc(0.35 * Math.cos(angle), 0.35 * Math.sin(angle), 0.107, 0, TURN, true)
      disc.holes.push(hole)
    }
    return disc
  }, [])
  return (
    <group position-x={1.57}>
      <mesh rotation-y={Math.PI / 2} castShadow receiveShadow>
        <extrudeGeometry args={[face, { depth: 0.15, curveSegments: 22, bevelEnabled: false }]} />
        <meshStandardMaterial color="#56676d" metalness={0.78} roughness={0.26} />
      </mesh>
      <Axle x={0.12} radius={0.17} length={0.16} color="#adb8bc" />
      <Block at={[0.155, 0.49, 0]} size={[0.015, 0.12, 0.047]} color="#f8cf7b" />
    </group>
  )
})

export function Motor({
  separation = 0,
  easeSeparation = false,
  speed = 0,
  handAngle = 0,
  flywheel = false,
  selected,
  onSelect,
}: {
  separation?: number
  easeSeparation?: boolean
  speed?: number
  handAngle?: number
  flywheel?: boolean
  selected?: Part
  onSelect?: (p: Part) => void
}) {
  const root = useRef<Group>(null)
  const pieces = useRef<Partial<Record<Part, Group | null>>>({})
  const shown = useRef(separation)
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    invalidate()
  }, [separation, easeSeparation, speed, handAngle, invalidate])
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.08)
    const distance = separation - shown.current
    shown.current =
      easeSeparation && Math.abs(distance) > 0.001
        ? shown.current + distance * (1 - Math.exp(-8 * dt))
        : separation
    const s = shown.current
    if (root.current) root.current.position.x = s * 0.38
    const { housing, armature, cap } = pieces.current
    if (housing) housing.position.x = s * 0.67
    if (cap) cap.position.x = -1.18 - s * 1.73
    if (armature) {
      armature.position.x = -s * 0.82
      armature.rotation.x += speed * dt
    }
    if (shown.current !== separation || speed > 0) state.invalidate()
  })
  return (
    <group ref={root}>
      {partIds.map((part) => (
        <group
          key={part}
          name={part}
          rotation-x={part === 'armature' ? handAngle : 0}
          ref={(node) => {
            pieces.current[part] = node
          }}
          onClick={onSelect ? (e) => pick(e, () => onSelect(part)) : undefined}
        >
          <MotorPart part={part} selected={selected === part} />
          {part === 'armature' && flywheel && <Flywheel />}
        </group>
      ))}
    </group>
  )
}

export function MotorStand(props: Parameters<typeof Motor>[0]) {
  return (
    <>
      <Block at={[0, 0.09, 0]} size={[3, 0.22, 1.67]} color="#667c83" />
      <group position={[0, 1.06, 0]}>
        <Motor {...props} />
      </group>
    </>
  )
}
