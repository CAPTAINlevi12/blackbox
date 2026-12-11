import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { Group, Object3D, Plane, Raycaster, Vector2, Vector3 } from 'three'
import { Block, Tag, type XYZ } from './Geometry'
import { MotorPart } from './Motor'
import { partIds, parts, stations, type SimulationProps } from './types'
import type { Part } from '../lesson'

type Props = Extract<SimulationProps, { kind: 'construct' }>
const columns = [-2.7, 0, 2.7]
const rackZ = 1.38,
  dockZ = -1.32,
  partY = 0.91
const dragPlane = new Plane(new Vector3(0, 1, 0), -partY)

function markedParent(hit: Object3D | undefined, key: 'part' | 'station') {
  for (let obj = hit; obj; obj = obj.parent ?? undefined) {
    if (obj.userData[key] !== undefined) return obj
  }
}

export default function AssemblyBench(props: Props) {
  const { camera, gl, invalidate } = useThree()
  const components = useRef<Group>(null)
  const docks = useRef<Group>(null)
  const latest = useRef(props)
  useLayoutEffect(() => {
    latest.current = props
  }, [props])
  const [over, setOver] = useState<number | null>(null)

  useEffect(() => {
    const canvas = gl.domElement
    const ray = new Raycaster(),
      cursor = new Vector2(),
      point = new Vector3()
    let held: {
      pointer: number
      start: Vector2
      object: Object3D
      part?: Part
      station?: number
      origin: Vector3
      offset: Vector3
      moved: boolean
    } | null = null
    function aim(e: PointerEvent) {
      const bounds = canvas.getBoundingClientRect()
      cursor.set(
        ((e.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((e.clientY - bounds.top) / bounds.height) * 2,
      )
      ray.setFromCamera(cursor, camera)
    }
    function dockUnderPointer() {
      const hit = docks.current && ray.intersectObject(docks.current)[0]
      const target = markedParent(hit?.object, 'station')
      return target ? Number(target.userData.station) : null
    }
    function reset() {
      if (!held) return
      const { object, origin, pointer, part } = held
      held = null
      if (part) object.position.copy(origin)
      if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
      canvas.style.cursor = ''
      setOver(null)
      invalidate()
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || held || !components.current || !docks.current) return
      aim(e)
      const hit = ray.intersectObjects([components.current, docks.current])[0]
      const part = markedParent(hit?.object, 'part')
      const station = markedParent(hit?.object, 'station')
      const object = part ?? station
      if (!object || (!part && !latest.current.held)) return
      if (!ray.ray.intersectPlane(dragPlane, point)) return
      // Intercept the piece before OrbitControls takes this pointer. Empty space still orbits normally.
      e.stopImmediatePropagation()
      e.preventDefault()
      held = {
        pointer: e.pointerId,
        start: new Vector2(e.clientX, e.clientY),
        object,
        part: part?.userData.part,
        station: station?.userData.station,
        origin: object.position.clone(),
        offset: object.position.clone().sub(point),
        moved: false,
      }
      canvas.setPointerCapture(e.pointerId)
      if (part) {
        latest.current.onSelect(part.userData.part)
        canvas.style.cursor = 'grabbing'
      }
    }
    function move(e: PointerEvent) {
      if (!held || e.pointerId !== held.pointer) return
      e.stopImmediatePropagation()
      if (Math.hypot(e.clientX - held.start.x, e.clientY - held.start.y) > 5) held.moved = true
      if (!held.moved || !held.part) return
      aim(e)
      if (!ray.ray.intersectPlane(dragPlane, point)) return
      held.object.position.copy(point).add(held.offset)
      held.object.position.y = partY + 0.22
      setOver(dockUnderPointer())
      invalidate()
    }
    function up(e: PointerEvent) {
      if (!held || e.pointerId !== held.pointer) return
      e.stopImmediatePropagation()
      aim(e)
      const { part, station, moved, object } = held
      const destination = dockUnderPointer()
      const backOnRack =
        object.position.z > 0.6 && object.position.z < 2.65 && Math.abs(object.position.x) < 4.1
      reset()
      if (part && moved) {
        if (destination !== null) latest.current.onPlace(part, destination)
        else if (backOnRack) latest.current.onRemove(part)
      } else if (!moved && station !== undefined && latest.current.held) {
        latest.current.onPlace(latest.current.held, station)
      }
    }
    canvas.addEventListener('pointerdown', down, true)
    canvas.addEventListener('pointermove', move, true)
    canvas.addEventListener('pointerup', up, true)
    canvas.addEventListener('pointercancel', reset)
    canvas.addEventListener('lostpointercapture', reset)
    window.addEventListener('blur', reset)
    return () => {
      canvas.removeEventListener('pointerdown', down, true)
      canvas.removeEventListener('pointermove', move, true)
      canvas.removeEventListener('pointerup', up, true)
      canvas.removeEventListener('pointercancel', reset)
      canvas.removeEventListener('lostpointercapture', reset)
      window.removeEventListener('blur', reset)
      reset()
    }
  }, [camera, gl, invalidate])

  return (
    <>
      <Block size={[8.55, 0.15, 5.05]} at={[0, 0.06, 0]} color="#bdc9ce" metal={0.1} />
      <group ref={docks}>
        {stations.map((name, i) => (
          <group key={name} position={[columns[i], 0, dockZ]} userData={{ station: i }}>
            <Block
              size={[2.44, 0.12, 1.67]}
              at={[0, 0.19, 0]}
              color={over === i ? '#197575' : '#79929a'}
            />
            <Block
              size={[2.25, 0.03, 1.47]}
              at={[0, 0.265, 0]}
              color={over === i ? '#a4d9c9' : '#d5e2df'}
            />
            <Tag text={`${i + 1} · ${name}`} at={[0, 0.38, 0.83]} width={1.91} color="#a6f4eb" />
          </group>
        ))}
      </group>
      {partIds.map((part, i) => (
        <group key={part} position={[columns[i], 0, rackZ]}>
          <Block size={[2.47, 0.07, 1.68]} at={[0, 0.16, 0]} color="#87949c" />
          <Tag text={parts[part].name} at={[0, 0.28, 0.94]} width={1.73} />
        </group>
      ))}
      <group ref={components}>
        {partIds.map((part, i) => {
          const station = props.slots.indexOf(part)
          const position: XYZ =
            station === -1 ? [columns[i], partY, rackZ] : [columns[station], partY, dockZ]
          return (
            <group key={part} position={position} userData={{ part }}>
              <group scale={0.76} rotation-y={part === 'armature' ? (props.angle * Math.PI) / 180 : 0}>
                <MotorPart part={part} selected={props.held === part} />
              </group>
            </group>
          )
        })}
      </group>
    </>
  )
}
