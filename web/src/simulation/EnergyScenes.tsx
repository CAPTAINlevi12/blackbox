import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import {
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  Raycaster,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three'
import { Block, Cable, Tag } from './Geometry'
import { pick } from './Stage'
import type { SimulationProps } from './types'

const TAU = Math.PI * 2
type BulbProps = Extract<SimulationProps, { kind: 'bulb' }>
type SolarProps = Extract<SimulationProps, { kind: 'solar' }>

const Glass = memo(function Glass({ select }: { select: () => void }) {
  const profile = useMemo(
    () =>
      new CatmullRomCurve3(
        [
          [0.31, 1.03],
          [0.34, 1.3],
          [0.42, 1.54],
          [0.66, 1.85],
          [0.78, 2.17],
          [0.75, 2.46],
          [0.6, 2.71],
          [0.34, 2.89],
          [0, 2.96],
        ].map(([r, y]) => new Vector3(r, y, 0)),
      )
        .getPoints(54)
        .map((p) => new Vector2(Math.max(0, p.x), p.y)),
    [],
  )
  return (
    <mesh onClick={(e) => pick(e, select)} renderOrder={2}>
      <latheGeometry args={[profile, 72]} />
      <meshPhysicalMaterial
        color="#a2cbdf"
        transparent
        opacity={0.23}
        depthWrite={false}
        roughness={0.11}
        metalness={0.06}
        clearcoat={1}
        side={DoubleSide}
      />
    </mesh>
  )
})

function Lamp({ reading, glass, onPart }: Pick<BulbProps, 'reading' | 'glass' | 'onPart'>) {
  const coil = useMemo(
    () =>
      new CatmullRomCurve3(
        Array.from({ length: 301 }, (_, i) => {
          const t = i / 300,
            a = TAU * 16 * t
          return new Vector3(
            (t - 0.5) * 0.93,
            2.11 - 0.09 * Math.sin(Math.PI * t) + 0.062 * Math.cos(a),
            0.062 * Math.sin(a),
          )
        }),
      ),
    [],
  )
  const thread = useMemo(
    () =>
      new CatmullRomCurve3(
        Array.from({ length: 145 }, (_, i) => {
          const t = i / 144,
            a = TAU * 4 * t
          return new Vector3(0.313 * Math.cos(a), 0.68 + t * 0.43, 0.313 * Math.sin(a))
        }),
      ),
    [],
  )
  const glow = reading?.glow ?? 0
  const heat = Math.pow(glow, 0.27)
  const tone = new Color('#483d36')
    .lerp(new Color('#ff852e'), Math.min(1, heat * 1.7))
    .lerp(new Color('#fff0bd'), heat * heat)
  return (
    <group position-x={-0.55}>
      <group onClick={(e) => pick(e, () => onPart('base'))}>
        <mesh position-y={0.32} castShadow receiveShadow>
          <cylinderGeometry args={[0.44, 0.61, 0.28, 52]} />
          <meshStandardMaterial color="#d7dbd0" roughness={0.32} />
        </mesh>
        <mesh position-y={0.51} castShadow>
          <cylinderGeometry args={[0.41, 0.44, 0.24, 52]} />
          <meshStandardMaterial color="#e5e7de" roughness={0.24} />
        </mesh>
        <mesh position-y={0.86} castShadow>
          <cylinderGeometry args={[0.308, 0.3, 0.52, 48]} />
          <meshStandardMaterial color="#b39359" metalness={0.76} roughness={0.29} />
        </mesh>
        <mesh castShadow>
          <tubeGeometry args={[thread, 144, 0.042, 8, false]} />
          <meshStandardMaterial color="#dbc08b" metalness={0.78} roughness={0.29} />
        </mesh>
      </group>
      <mesh position-y={1.38}>
        <cylinderGeometry args={[0.09, 0.15, 0.62, 20]} />
        <meshStandardMaterial color="#b3d1d2" transparent opacity={0.65} />
      </mesh>
      {[-1, 1].map((s) => (
        <Cable
          key={s}
          points={[
            [s * 0.1, 1.1, 0],
            [s * 0.13, 1.55, 0],
            [s * 0.43, 1.94, 0],
            [s * 0.465, 2.172, 0],
          ]}
          radius={0.022}
          color="#667175"
        />
      ))}
      <mesh onClick={(e) => pick(e, () => onPart('filament'))}>
        <tubeGeometry args={[coil, 304, 0.022, 8, false]} />
        <meshStandardMaterial
          color={tone}
          emissive={tone}
          emissiveIntensity={glow * 2.3}
          roughness={0.34}
          metalness={0.35}
        />
      </mesh>
      {glow > 0.002 && (
        <pointLight position={[0, 2.03, 0]} color="#ffbb6b" intensity={glow * 2.8} distance={4} />
      )}
      {glass && <Glass select={() => onPart('glass')} />}
    </group>
  )
}

export function BulbScene(props: BulbProps) {
  return (
    <>
      <Block size={[4.12, 0.15, 2.08]} at={[0.1, 0.08, 0]} color="#bbc5bf" metal={0.13} />
      <Lamp reading={props.reading} glass={props.glass} onPart={props.onPart} />
      <Block size={[1.05, 0.38, 0.86]} at={[1.3, 0.35, 0.04]} color="#677e83" />
      <group position={[1.3, 0.58, 0.07]} onClick={(e) => pick(e, props.onPower)}>
        <Block size={[0.52, 0.09, 0.55]} color="#253941" />
        <group rotation-x={props.powered ? -0.32 : 0.32}>
          <Block
            size={[0.39, 0.16, 0.53]}
            at={[0, 0.09, 0]}
            color={props.powered ? '#397c66' : '#9c5844'}
          />
        </group>
        <Tag text={props.powered ? 'I  /  ON' : 'O  /  OFF'} at={[0, 0.47, -0.1]} width={0.98} />
      </group>
      <Cable
        points={[
          [1.11, 0.39, 0.43],
          [0.91, 0.3, 0.8],
          [0.13, 0.24, 0.86],
          [-0.3, 0.36, 0.28],
        ]}
        radius={0.042}
        color="#ad4f36"
      />
      <Cable
        points={[
          [1.49, 0.39, 0.43],
          [1.69, 0.21, 0.8],
          [0.51, 0.2, 0.95],
          [-0.76, 0.3, 0.4],
        ]}
        radius={0.04}
        color="#34464c"
      />
      <Tag
        text={`${props.powered ? props.volts : 0} V DC`}
        at={[1.28, 0.26, 0.67]}
        width={1.0}
        display
      />
      <Tag text="W / 6 V · 3 W" at={[-0.63, 0.28, 0.87]} width={1.4} />
    </>
  )
}

function cellTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 960
  canvas.height = 640
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#d8e0df'
  ctx.fillRect(0, 0, 960, 640)
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 6; col++) {
      const x = col * 160 + 3,
        y = row * 160 + 3,
        s = 154,
        k = 12
      ctx.beginPath()
      ctx.moveTo(x + k, y)
      ctx.lineTo(x + s - k, y)
      ctx.lineTo(x + s, y + k)
      ctx.lineTo(x + s, y + s - k)
      ctx.lineTo(x + s - k, y + s)
      ctx.lineTo(x + k, y + s)
      ctx.lineTo(x, y + s - k)
      ctx.lineTo(x, y + k)
      ctx.closePath()
      ctx.fillStyle = ['#183555', '#1b3b61', '#203e61'][(row + 2 * col) % 3]
      ctx.fill()
      ctx.save()
      ctx.clip()
      ctx.strokeStyle = '#688197'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let j = 4; j < 154; j += 7) {
        ctx.moveTo(x, y + j)
        ctx.lineTo(x + s, y + j)
      }
      ctx.stroke()
      ctx.fillStyle = '#b3c6cc'
      for (const bus of [38, 78, 118]) ctx.fillRect(x + bus, y, 2.4, s)
      ctx.restore()
    }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

/** Native capture lets the tilt handle move the hinge while the rest of the viewport stays orbitable. */
function TiltHandle({ tilt, onTilt }: { tilt: number; onTilt: (angle: number) => void }) {
  const group = useRef<Group>(null),
    input = useRef({ tilt, onTilt })
  const { gl, camera } = useThree()
  useLayoutEffect(() => {
    input.current = { tilt, onTilt }
  }, [tilt, onTilt])
  useEffect(() => {
    const canvas = gl.domElement,
      ray = new Raycaster(),
      ndc = new Vector2()
    let drag: { id: number; y: number; angle: number; height: number } | null = null
    function down(e: PointerEvent) {
      if (!group.current || !e.isPrimary || e.button !== 0 || drag) return
      const b = canvas.getBoundingClientRect()
      ndc.set((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height)
      ray.setFromCamera(ndc, camera)
      if (!ray.intersectObject(group.current, true).length) return
      e.stopImmediatePropagation()
      e.preventDefault()
      drag = { id: e.pointerId, y: e.clientY, angle: input.current.tilt, height: b.height }
      canvas.setPointerCapture(e.pointerId)
      canvas.style.cursor = 'ns-resize'
    }
    function move(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      e.stopImmediatePropagation()
      input.current.onTilt(
        Math.round(Math.min(90, Math.max(0, drag.angle + ((drag.y - e.clientY) * 180) / drag.height))),
      )
    }
    function release() {
      if (!drag) return
      const { id } = drag
      drag = null
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
      canvas.style.cursor = ''
    }
    function up(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return
      e.stopImmediatePropagation()
      release()
    }
    canvas.addEventListener('pointerdown', down, true)
    canvas.addEventListener('pointermove', move, true)
    canvas.addEventListener('pointerup', up, true)
    canvas.addEventListener('pointercancel', up, true)
    canvas.addEventListener('lostpointercapture', release)
    window.addEventListener('blur', release)
    return () => {
      canvas.removeEventListener('pointerdown', down, true)
      canvas.removeEventListener('pointermove', move, true)
      canvas.removeEventListener('pointerup', up, true)
      canvas.removeEventListener('pointercancel', up, true)
      canvas.removeEventListener('lostpointercapture', release)
      window.removeEventListener('blur', release)
      release()
    }
  }, [camera, gl])
  return (
    <group position={[2.1, 0, -0.64]} ref={group}>
      <Block size={[0.35, 0.09, 0.1]} at={[-0.11, 0, 0]} color="#687e85" />
      <mesh castShadow>
        <sphereGeometry args={[0.17, 24, 16]} />
        <meshStandardMaterial color="#cb702c" />
      </mesh>
      <Tag text="Drag tilt" at={[0, 0.26, 0]} width={0.96} />
    </group>
  )
}

export function SolarScene({ settings, watts, onTilt, onAlign, onPart }: SolarProps) {
  const texture = useMemo(cellTexture, [])
  useEffect(() => () => texture.dispose(), [texture])
  const radians = Math.PI / 180,
    angle = settings.elevation * radians
  const beam = useMemo(() => new Vector3(0, -Math.sin(angle), -Math.cos(angle)), [angle])
  const center = new Vector3(-1.25, 1.5, 0)
  const source = center.clone().addScaledVector(beam, -1.83)
  return (
    <>
      <Block size={[3.65, 0.18, 2.65]} at={[0, 0.07, 0]} color="#b9c5c7" metal={0.17} />
      {[-1.53, 1.53].map((x) => (
        <group key={x}>
          <Block size={[0.14, 1.31, 0.3]} at={[x, 0.81, 0]} color="#647e88" />
          <Block size={[0.51, 0.1, 0.81]} at={[x, 0.18, 0]} color="#7b9197" />
        </group>
      ))}
      <group position={[0, 1.52, 0]} rotation-x={settings.tilt * radians}>
        <group onClick={(e) => pick(e, () => onPart('frame'))}>
          <Block size={[3.91, 0.12, 2.57]} color="#7e919a" metal={0.72} />
        </group>
        <mesh
          position-y={0.068}
          rotation-x={-Math.PI / 2}
          receiveShadow
          onClick={(e) => pick(e, () => onPart('cells'))}
        >
          <planeGeometry args={[3.78, 2.44]} />
          <meshStandardMaterial map={texture} roughness={0.32} metalness={0.19} />
        </mesh>
        {settings.shade > 0 && (
          <mesh
            position-y={0.085}
            rotation-x={-Math.PI / 2}
            onClick={(e) => pick(e, () => onPart('cells'))}
          >
            <planeGeometry args={[3.78, 2.44]} />
            <meshBasicMaterial
              color="#3b494e"
              transparent
              opacity={(settings.shade / 100) * 0.92}
              depthWrite={false}
            />
          </mesh>
        )}
        <group onClick={(e) => pick(e, () => onPart('junction'))}>
          <Block size={[0.69, 0.25, 0.45]} at={[0.38, -0.17, -0.5]} color="#303d43" />
          <Cable
            points={[
              [0.32, -0.26, -0.49],
              [0.33, -0.54, -0.42],
              [0.62, -0.67, -0.19],
              [0.95, -0.44, 0.11],
            ]}
            radius={0.034}
            color="#404b4c"
          />
        </group>
        <TiltHandle tilt={settings.tilt} onTilt={onTilt} />
      </group>
      <group position={source} onClick={(e) => pick(e, onAlign)}>
        <mesh>
          <sphereGeometry args={[0.19, 24, 16]} />
          <meshBasicMaterial color="#efa735" />
        </mesh>
        <Tag text="Aim at sun" at={[0, 0.32, 0]} width={1.12} />
      </group>
      {settings.irradiance > 0 &&
        [-0.45, 0, 0.45].map((x) => (
          <arrowHelper
            key={x}
            args={[
              beam,
              source
                .clone()
                .add(new Vector3(x, 0, 0))
                .addScaledVector(beam, 0.29),
              1.32,
              0xc48528,
              0.16,
              0.09,
            ]}
          />
        ))}
      <Tag
        text={watts === null ? 'DC  /  —' : `${watts.toFixed(1)} W DC`}
        at={[0.45, 0.31, 1.33]}
        width={1.45}
        display
      />
    </>
  )
}
