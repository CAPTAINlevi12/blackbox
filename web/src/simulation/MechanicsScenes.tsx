import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, Path, Plane, Raycaster, Shape, Vector2, Vector3 } from 'three'
import { Block, Cable, Tag } from './Geometry'
import Stage, { pick } from './Stage'
import type { SimulationProps } from './types'

const DEG = Math.PI / 180
type Swing = Extract<SimulationProps, { kind: 'pendulum' }>
type Train = Extract<SimulationProps, { kind: 'gears' }>
type Lift = Extract<SimulationProps, { kind: 'hydraulics' }>

function SwingRig(props: Swing) {
  const pivot = useRef<Group>(null),
    bob = useRef<Group>(null),
    elapsed = useRef(0)
  const latest = useRef(props)
  const { gl, camera, invalidate } = useThree()
  useLayoutEffect(() => {
    latest.current = props
  }, [props])
  useLayoutEffect(() => {
    elapsed.current = 0
    if (pivot.current) pivot.current.rotation.z = props.settings.angle_deg * DEG
    invalidate()
  }, [props.settings.angle_deg, props.running, props.reading, invalidate])
  useFrame((state, dt) => {
    const r = props.reading
    if (!props.running || !r?.period_s || !pivot.current) return
    elapsed.current = (elapsed.current + Math.min(dt, 0.12)) % r.period_s
    const position = (elapsed.current / r.period_s) * (r.angles.length - 1),
      i = Math.floor(position)
    pivot.current.rotation.z = (r.angles[i] + (r.angles[i + 1] - r.angles[i]) * (position - i)) * DEG
    state.invalidate()
  })
  useEffect(() => {
    const canvas = gl.domElement,
      ray = new Raycaster(),
      ndc = new Vector2(),
      point = new Vector3()
    const plane = new Plane(new Vector3(0, 0, 1), 0)
    let pointer: number | null = null
    function aim(e: PointerEvent) {
      const r = canvas.getBoundingClientRect()
      ndc.set((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height)
      ray.setFromCamera(ndc, camera)
    }
    function down(e: PointerEvent) {
      if (!bob.current || !pivot.current || pointer !== null || !e.isPrimary || e.button !== 0) return
      aim(e)
      if (!ray.intersectObject(bob.current, true).length) return
      e.stopImmediatePropagation()
      e.preventDefault()
      pointer = e.pointerId
      canvas.setPointerCapture(pointer)
      canvas.style.cursor = 'grabbing'
      latest.current.onPull(Math.round(pivot.current.rotation.z / DEG))
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== pointer) return
      e.stopImmediatePropagation()
      aim(e)
      if (ray.ray.intersectPlane(plane, point))
        latest.current.onPull(
          Math.max(-75, Math.min(75, Math.round(Math.atan2(point.x, 3.24 - point.y) / DEG))),
        )
    }
    function finish(release: boolean) {
      if (pointer === null) return
      const id = pointer
      pointer = null
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
      canvas.style.cursor = ''
      if (release) latest.current.onRelease()
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== pointer) return
      e.stopImmediatePropagation()
      finish(true)
    }
    function cancel() {
      finish(false)
    }
    canvas.addEventListener('pointerdown', down, true)
    canvas.addEventListener('pointermove', move, true)
    canvas.addEventListener('pointerup', up, true)
    canvas.addEventListener('pointercancel', cancel)
    canvas.addEventListener('lostpointercapture', cancel)
    window.addEventListener('blur', cancel)
    return () => {
      canvas.removeEventListener('pointerdown', down, true)
      canvas.removeEventListener('pointermove', move, true)
      canvas.removeEventListener('pointerup', up, true)
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('lostpointercapture', cancel)
      window.removeEventListener('blur', cancel)
      cancel()
    }
  }, [gl, camera])
  const length = props.settings.length_m * 1.32
  return (
    <>
      <Block size={[5.6, 0.18, 1.8]} at={[0, 0.07, -0.23]} color="#b5c3c5" />
      {[-2.48, 2.48].map((x) => (
        <group key={x}>
          <Block size={[0.14, 3.06, 0.19]} at={[x, 1.67, -0.34]} color="#637d88" />
          <Block size={[0.53, 0.11, 0.69]} at={[x, 0.2, -0.34]} color="#52696f" />
        </group>
      ))}
      <Block size={[5.14, 0.19, 0.23]} at={[0, 3.24, -0.32]} color="#758f96" />
      <Block size={[0.22, 0.21, 0.52]} at={[0, 3.24, -0.08]} color="#956e36" />
      <group ref={pivot} position={[0, 3.24, 0]}>
        <mesh position-y={-length / 2}>
          <cylinderGeometry args={[0.014, 0.014, length, 10]} />
          <meshStandardMaterial color="#4e5b5b" />
        </mesh>
        <group ref={bob} position-y={-length}>
          <mesh castShadow>
            <sphereGeometry args={[0.18 * Math.cbrt(props.settings.mass_g / 150), 36, 24]} />
            <meshStandardMaterial color="#ba8a4a" metalness={0.73} roughness={0.24} />
          </mesh>
        </group>
      </group>
      <Tag text={`${props.settings.length_m.toFixed(2)} m`} at={[-1.68, 3.55, -0.22]} width={1.0} />
      <Tag text="Centre line" at={[0, 0.34, 0.59]} width={1.24} />
      <Block at={[0, 0.21, 0.13]} size={[0.32, 0.11, 0.5]} color="#3f555d" />
    </>
  )
}

export function SwingStage(props: Swing) {
  return (
    <Stage
      title="3D · Pendulum stand"
      view="pendulum"
      hint="Drag the brass bob to set the release angle, then let go. The controls below also work without dragging."
      tools={
        <>
          <span>
            {props.running && props.settings.angle_deg !== 0 ? 'Swinging' : 'Ready'} ·{' '}
            {props.settings.angle_deg}° release
          </span>
          <button type="button" onClick={props.running ? props.onStop : props.onRelease}>
            {props.running ? 'Hold at start' : 'Release bob'}
          </button>
        </>
      }
    >
      <SwingRig {...props} />
    </Stage>
  )
}

const GEAR_MODULE = 0.072
function gearProfile(teeth: number) {
  const pitch = (GEAR_MODULE * teeth) / 2,
    base = pitch * Math.cos(20 * DEG),
    tip = pitch + GEAR_MODULE,
    root = pitch - 1.25 * GEAR_MODULE
  const shape = new Shape(),
    inv = (a: number) => Math.tan(a) - a
  const half = (r: number) =>
    Math.PI / (2 * teeth) + inv(20 * DEG) - inv(Math.acos(Math.min(1, base / r)))
  const point = (r: number, a: number, first = false) => {
    const x = r * Math.cos(a),
      y = r * Math.sin(a)
    if (first) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  for (let n = 0; n < teeth; n++) {
    const a = (n * 2 * Math.PI) / teeth,
      start = Math.max(base, root)
    point(root, a - half(start), n === 0)
    for (let i = 0; i <= 4; i++) {
      const r = start + ((tip - start) * i) / 4
      point(r, a - half(r))
    }
    point(tip, a)
    for (let i = 4; i >= 0; i--) {
      const r = start + ((tip - start) * i) / 4
      point(r, a + half(r))
    }
    point(root, a + half(start))
  }
  shape.closePath()
  for (let n = 0; n < 3; n++) {
    const a = (2 * Math.PI * n) / 3,
      circle = new Path()
    circle.absarc(
      pitch * 0.55 * Math.cos(a),
      pitch * 0.55 * Math.sin(a),
      pitch * 0.14,
      0,
      2 * Math.PI,
      true,
    )
    shape.holes.push(circle)
  }
  return shape
}

function Wheel({ teeth, color }: { teeth: number; color: string }) {
  const face = useMemo(() => gearProfile(teeth), [teeth]),
    radius = (GEAR_MODULE * teeth) / 2
  return (
    <>
      <mesh position-z={-0.13} castShadow receiveShadow>
        <extrudeGeometry args={[face, { depth: 0.26, curveSegments: 12, bevelEnabled: false }]} />
        <meshStandardMaterial color={color} metalness={0.65} roughness={0.32} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-z={0.16}>
        <cylinderGeometry args={[0.145, 0.145, 0.18, 24]} />
        <meshStandardMaterial color="#56656c" metalness={0.7} />
      </mesh>
      <Block size={[0.06, radius * 0.36, 0.025]} at={[0, radius * 0.64, 0.146]} color="#fcdea1" />
    </>
  )
}

function GearRig(props: Train) {
  const wheels = useRef<(Group | null)[]>([]),
    phase = useRef(0),
    priorSteps = useRef(props.steps)
  const counts = props.settings.idler
    ? [props.settings.driver, 20, props.settings.driven]
    : [props.settings.driver, props.settings.driven]
  const radii = counts.map((n) => (GEAR_MODULE * n) / 2)
  let cursor = -radii.reduce((a, b) => a + b, 0)
  const centers = radii.map((r) => {
    const x = cursor + r
    cursor += 2 * r
    return x
  })
  useFrame((state, dt) => {
    phase.current += ((props.steps - priorSteps.current) * 2 * Math.PI) / props.settings.driver
    priorSteps.current = props.steps
    if (props.running && props.reading)
      phase.current += (Math.min(dt, 0.1) * props.settings.rpm * 2 * Math.PI) / 60
    counts.forEach((n, i) => {
      const obj = wheels.current[i]
      if (obj)
        obj.rotation.z = ((i % 2 ? -1 : 1) * phase.current * counts[0]) / n + (i % 2 ? Math.PI / n : 0)
    })
    if (props.running && props.settings.rpm && props.reading) state.invalidate()
  })
  return (
    <>
      <Block size={[6.8, 0.17, 1.8]} at={[0, 0.07, -0.18]} color="#b4c2c7" />
      {counts.map((teeth, i) => {
        const input = i === 0,
          output = i === counts.length - 1
        return (
          <group key={`${i}-${teeth}`} position={[centers[i], 1.96, 0]}>
            <Block size={[0.29, 1.82, 0.29]} at={[0, -0.91, -0.32]} color="#586d76" />
            <group
              ref={(o) => {
                wheels.current[i] = o
              }}
              onClick={input ? (e) => pick(e, props.onStep) : undefined}
            >
              <Wheel teeth={teeth} color={input ? '#b47734' : output ? '#397c89' : '#8c8d95'} />
            </group>
            <Tag
              text={`${input ? 'IN' : output ? 'OUT' : 'IDLER'} · ${teeth}T`}
              at={[0, -1.63, 0.48]}
              width={1.06}
            />
          </group>
        )
      })}
    </>
  )
}

export function GearStage(props: Train) {
  return (
    <Stage
      title="3D · Spur gear train"
      view="gears"
      hint="Tap the brass input gear to advance it by one tooth. Tracking marks show rotation; positive speed is counterclockwise from the front."
      tools={
        <>
          <span>
            {props.reading ? `${props.reading.output_rpm.toFixed(1)} rpm output` : 'Setting gears…'}
          </span>
          <button type="button" onClick={props.onToggle}>
            {props.running ? 'Pause drive' : 'Run drive'}
          </button>
          <button type="button" onClick={props.onStep}>
            Step one tooth
          </button>
          <button type="button" aria-pressed={props.settings.idler} onClick={props.onIdler}>
            {props.settings.idler ? 'Remove idler' : 'Fit idler'}
          </button>
        </>
      }
    >
      <GearRig {...props} />
    </Stage>
  )
}

function Barrel({ x, radius, height }: { x: number; radius: number; height: number }) {
  return (
    <group position-x={x}>
      <mesh position-y={0.24 + height / 2}>
        <cylinderGeometry args={[radius, radius, height, 40, 1, true]} />
        <meshStandardMaterial color="#91c8da" transparent opacity={0.24} depthWrite={false} />
      </mesh>
      {[0.24, 0.24 + height].map((y) => (
        <mesh key={y} position-y={y} rotation-x={Math.PI / 2}>
          <torusGeometry args={[radius, 0.043, 8, 36]} />
          <meshStandardMaterial color="#566f7a" metalness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

function LiftRig({ settings, onPump, onDrain }: Lift) {
  const ram = useRef<Group>(null),
    oil = useRef<Group>(null),
    lever = useRef<Group>(null)
  const last = useRef(settings.volume_ml),
    stroke = useRef(1),
    target = (settings.volume_ml / settings.ram_cm2 / 8) * 1.18
  const height = useRef(target)
  useFrame((state, dt) => {
    if (settings.volume_ml > last.current) stroke.current = 0
    last.current = settings.volume_ml
    stroke.current = Math.min(1, stroke.current + Math.min(0.1, dt) * 2)
    height.current += (target - height.current) * (1 - Math.exp(-12 * Math.min(dt, 0.1)))
    if (Math.abs(target - height.current) < 0.001) height.current = target
    if (ram.current) ram.current.position.y = height.current
    if (oil.current) oil.current.scale.y = 0.29 + height.current
    if (lever.current) lever.current.position.y = -0.48 * Math.sin(Math.PI * stroke.current)
    if (stroke.current < 1 || height.current !== target) state.invalidate()
  })
  const small = 0.23 * Math.sqrt(settings.input_cm2 / 2),
    big = 0.23 * Math.sqrt(settings.ram_cm2 / 2)
  return (
    <>
      <Block size={[5.8, 0.18, 2.04]} at={[0, 0.08, 0]} color="#b7c5c8" />
      <Cable
        points={[
          [-1.48, 0.37, 0],
          [-1.42, 0.3, 0.65],
          [-0.52, 0.3, 0.77],
          [0.69, 0.3, 0.77],
          [1.18, 0.37, 0.23],
        ]}
        radius={0.095}
        color="#397793"
      />
      <Barrel x={-1.48} radius={small + 0.035} height={1.02} />
      <mesh position={[-1.48, 0.55, 0]}>
        <cylinderGeometry args={[small, small, 0.55, 32]} />
        <meshStandardMaterial color="#548d9e" />
      </mesh>
      <group ref={lever} onClick={(e) => pick(e, onPump)}>
        <mesh position={[-1.48, 1.24, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 1.08, 24]} />
          <meshStandardMaterial color="#a9babb" metalness={0.75} />
        </mesh>
        <Block size={[1.02, 0.18, 0.43]} at={[-1.48, 1.84, 0]} color="#b16d34" />
        <Tag text="Pump" at={[-1.48, 2.13, 0]} width={0.8} />
      </group>
      <Barrel x={1.18} radius={big + 0.045} height={1.66} />
      <group position={[1.18, 0.24, 0]}>
        <group ref={oil}>
          <mesh position-y={0.5}>
            <cylinderGeometry args={[big, big, 1, 40]} />
            <meshStandardMaterial color="#528ea4" />
          </mesh>
        </group>
      </group>
      <group ref={ram}>
        <mesh position={[1.18, 0.56, 0]} castShadow>
          <cylinderGeometry args={[big, big, 0.12, 36]} />
          <meshStandardMaterial color="#5a6e78" />
        </mesh>
        <mesh position={[1.18, 1.29, 0]} castShadow>
          <cylinderGeometry args={[big * 0.45, big * 0.45, 1.43, 32]} />
          <meshStandardMaterial color="#a5b6ba" metalness={0.8} />
        </mesh>
        <Block size={[1.96, 0.15, 1.45]} at={[1.18, 2.01, 0]} color="#5a6c75" />
        <Block
          size={[1.28, 0.22 + settings.load_kg * 0.006, 0.82]}
          at={[1.18, 2.195 + settings.load_kg * 0.003, 0]}
          color="#7f776c"
        />
        <Tag
          text={`${settings.load_kg} kg`}
          at={[1.18, 2.27 + settings.load_kg * 0.005, 0.48]}
          width={0.86}
        />
      </group>
      <group position={[-0.18, 0.3, 0.8]} onClick={(e) => pick(e, onDrain)}>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.19, 0.039, 8, 32]} />
          <meshStandardMaterial color="#ac533e" />
        </mesh>
        <Block size={[0.37, 0.05, 0.05]} color="#ad5a41" />
        <Tag text="Release" at={[0, 0.26, 0.14]} width={0.82} />
      </group>
    </>
  )
}

export function LiftStage(props: Lift) {
  return (
    <Stage
      title="3D · Hydraulic lift"
      view="hydraulics"
      hint="Press the orange plunger for one 50 mm pump stroke. The check valve holds the platform; the red valve drains it."
      tools={
        <>
          <span>
            {props.reading
              ? `${props.reading.height_mm.toFixed(1)} mm · ${props.reading.status}`
              : 'Reading the gauge…'}
          </span>
          <button type="button" disabled={!props.reading} onClick={props.onPump}>
            Pump one stroke
          </button>
          <button type="button" disabled={!props.settings.volume_ml} onClick={props.onDrain}>
            Open release valve
          </button>
        </>
      }
    >
      <LiftRig {...props} />
    </Stage>
  )
}
