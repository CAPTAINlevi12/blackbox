import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { Box, Focus, Grid2X2, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { PMREMGenerator } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import SceneBoundary from './SceneBoundary'

export const VIEW = {
  pendulum: { width: 7.0, height: 4.7, targetY: 1.8, direction: [2.2, 2.0, 9.5] },
  gears: { width: 7.4, height: 4.55, targetY: 1.6, direction: [2.5, 2.3, 10] },
  hydraulics: { width: 7, height: 4.65, targetY: 1.5, direction: [3.6, 3.6, 9] },
  bulb: { width: 5.8, height: 4.02, targetY: 1.52, direction: [3.1, 2.5, 8] },
  solar: { width: 7.25, height: 4.85, targetY: 1.35, direction: [4.3, 3.3, 8] },
  motor: { width: 6.9, height: 3.15, targetY: 1.05, direction: [4, 3.0, 8] },
  assembly: { width: 9.8, height: 5.9, targetY: 0.47, direction: [1.45, 8.4, 10] },
  circuit: { width: 8.2, height: 4.9, targetY: 0.45, direction: [1.65, 7.6, 9] },
} as const
type View = keyof typeof VIEW

export function pick(e: ThreeEvent<MouseEvent>, action: () => void) {
  e.stopPropagation()
  if (e.delta <= 5 && e.button === 0) action()
}

function Studio({
  view,
  controls,
  onLost,
  grid,
}: {
  view: View
  controls: RefObject<OrbitControls | null>
  onLost: () => void
  grid: boolean
}) {
  const { camera, gl, scene, size, invalidate } = useThree()
  useLayoutEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement)
    orbit.enablePan = false
    orbit.maxPolarAngle = Math.PI * 0.47
    orbit.minPolarAngle = 0.15
    const redraw = () => invalidate()
    orbit.addEventListener('change', redraw)
    controls.current = orbit
    return () => {
      controls.current = null
      orbit.removeEventListener('change', redraw)
      orbit.dispose()
    }
  }, [camera, controls, gl, invalidate])
  useLayoutEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    const setup = VIEW[view]
    const distance =
      Math.max((setup.width * size.height) / Math.max(size.width, 1), setup.height) /
      (2 * Math.tan(Math.PI / 10))
    orbit.target.set(0, setup.targetY, 0)
    camera.position.fromArray(setup.direction).normalize().multiplyScalar(distance).add(orbit.target)
    orbit.minDistance = distance * 0.42
    orbit.maxDistance = distance * 2.2
    orbit.update()
    orbit.saveState()
    invalidate()
  }, [camera, controls, invalidate, size.height, size.width, view])
  useEffect(() => {
    const room = new RoomEnvironment()
    const generator = new PMREMGenerator(gl)
    const lighting = generator.fromScene(room, 0.04, 0.1, 100, { size: 64 })
    scene.environment = lighting.texture
    scene.environmentIntensity = 0.78
    room.dispose()
    generator.dispose()
    gl.domElement.addEventListener('webglcontextlost', onLost)
    invalidate()
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', onLost)
      scene.environment = null
      lighting.dispose()
    }
  }, [gl, scene, invalidate, onLost])
  return (
    <>
      <color attach="background" args={['#ffffff']} />
      <fog attach="fog" args={['#ffffff', 14, 30]} />
      <hemisphereLight args={['#ffffff', '#8792a1', 0.84]} />
      <directionalLight
        position={[3, 8, 4]}
        intensity={1.8}
        color="#fff6ea"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5.8}
        shadow-camera-right={5.8}
        shadow-camera-top={5.8}
        shadow-camera-bottom={-5.8}
        shadow-normalBias={0.016}
      />
      <directionalLight position={[-4, 4, -5]} intensity={0.95} color="#d4eaff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position-y={-0.055} receiveShadow>
        <planeGeometry args={[150, 150]} />
        <shadowMaterial color="#42566b" transparent opacity={0.21} />
      </mesh>
      {grid && (
        <gridHelper
          args={[18, 36, '#a9bbc4', '#ced9df']}
          material-transparent
          material-opacity={0.33}
          position-y={-0.047}
        />
      )}
    </>
  )
}

export default function Stage({
  title,
  view = 'motor',
  hint,
  tools,
  children,
}: {
  title: string
  view?: View
  hint: string
  tools?: ReactNode
  children: ReactNode
}) {
  const frame = useRef<HTMLDivElement>(null)
  const controls = useRef<OrbitControls | null>(null)
  const [lost, setLost] = useState(false)
  const [grid, setGrid] = useState(true)
  const [onLost] = useState(() => () => setLost(true))
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const node = frame.current
    if (!node) return
    let onscreen = true
    const update = () => setVisible(onscreen && !document.hidden)
    const observer = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting
      update()
    })
    observer.observe(node)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  async function fullscreen() {
    if (document.fullscreenElement === frame.current) await document.exitFullscreen()
    else await frame.current?.requestFullscreen()
  }
  return (
    <div className="sim-stage" ref={frame}>
      <div className="sim-header">
        <span>
          <Box size={15} /> {title}
        </span>
        <div className="sim-camera-tools">
          <button
            type="button"
            title="Toggle reference grid"
            aria-label="Toggle reference grid"
            aria-pressed={grid}
            onClick={() => setGrid(!grid)}
          >
            <Grid2X2 size={15} />
          </button>
          <button
            type="button"
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => controls.current?.dollyIn(0.82)}
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => controls.current?.dollyOut(0.82)}
          >
            <ZoomOut size={16} />
          </button>
          <button
            type="button"
            title="Reset camera"
            aria-label="Reset camera"
            onClick={() => controls.current?.reset()}
          >
            <Focus size={16} />
          </button>
          {document.fullscreenEnabled && (
            <button
              type="button"
              title="Toggle full screen"
              aria-label="Toggle full screen"
              onClick={() => {
                void fullscreen().catch(() => {})
              }}
            >
              <Maximize2 size={15} />
            </button>
          )}
        </div>
      </div>
      {lost ? (
        <div className="scene-fallback">
          <p>The 3D graphics context was interrupted.</p>
          <button type="button" className="secondary" onClick={() => setLost(false)}>
            Restart 3D view
          </button>
        </div>
      ) : (
        <div
          className="sim-surface"
          tabIndex={0}
          role="group"
          aria-label={`${title}. Drag the background to orbit, scroll or pinch to zoom. Arrow keys rotate the view.`}
          onKeyDown={(e) => {
            const orbit = controls.current
            if (!orbit) return
            switch (e.key) {
              case 'ArrowLeft':
                orbit.rotateLeft(0.17)
                break
              case 'ArrowRight':
                orbit.rotateLeft(-0.17)
                break
              case 'ArrowUp':
                orbit.rotateUp(0.12)
                break
              case 'ArrowDown':
                orbit.rotateUp(-0.12)
                break
              case '+':
              case '=':
                orbit.dollyIn(0.82)
                break
              case '-':
                orbit.dollyOut(0.82)
                break
              default:
                return
            }
            e.preventDefault()
          }}
        >
          <SceneBoundary>
            <Canvas
              shadows="percentage"
              camera={{ fov: 36, near: 0.05, far: 180, position: [3, 5, 10] }}
              gl={{ antialias: true, alpha: false }}
              dpr={[1, 1.6]}
              frameloop={visible ? 'demand' : 'never'}
            >
              <Studio view={view} controls={controls} onLost={onLost} grid={grid} />
              {children}
            </Canvas>
          </SceneBoundary>
        </div>
      )}
      {tools && <div className="sim-tools">{tools}</div>}
      <div className="sim-caption">
        {hint} <span>Drag background to orbit · scroll or pinch to zoom.</span>
      </div>
    </div>
  )
}
