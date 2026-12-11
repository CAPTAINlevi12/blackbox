import { useEffect, useRef, useState, type RefObject } from 'react'
import { Power } from 'lucide-react'
import { MotorStand } from './Motor'
import { Dial } from './ElectricalBench'
import Stage from './Stage'
import type { DriveModel } from './types'

type Sample = { time: number; rpm: number; amps: number }

function armatureCurrent(drive: DriveModel, rpm: number, powered: boolean) {
  return powered ? (drive.volts - drive.emf_v_per_rpm * rpm) / drive.ohms : 0
}

function useMotorTrace(
  drive: DriveModel | undefined,
  powered: boolean,
  host: RefObject<HTMLDivElement | null>,
) {
  const shaft = useRef({ time: 0, rpm: 0 })
  const [samples, setSamples] = useState<Sample[]>([])
  useEffect(() => {
    if (!drive || !host.current) return
    let previous = performance.now()
    let visible = true
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      previous = performance.now()
    })
    observer.observe(host.current)
    function resetClock() {
      previous = performance.now()
    }
    document.addEventListener('visibilitychange', resetClock)
    function sample(dt: number, model: DriveModel) {
      const state = shaft.current
      // Exact speed between input changes: exponential under power, constant opposing torque while coasting.
      const next = powered
        ? model.equilibrium_rpm +
          (state.rpm - model.equilibrium_rpm) * Math.exp(-dt / model.time_constant_s)
        : state.rpm - model.coast_rpm_s * dt
      state.rpm = Math.max(0, next)
      state.time += dt
      const reading = { ...state, amps: armatureCurrent(model, state.rpm, powered) }
      setSamples((old) => [...old.filter((p) => p.time >= reading.time - 8).slice(-95), reading])
    }
    sample(0, drive)
    const timer = window.setInterval(() => {
      const now = performance.now(),
        dt = (now - previous) / 1000
      previous = now
      if (visible && !document.hidden) sample(dt, drive)
    }, 125)
    return () => {
      window.clearInterval(timer)
      observer.disconnect()
      document.removeEventListener('visibilitychange', resetClock)
    }
  }, [drive, powered, host])
  return samples
}

function Scope({ samples }: { samples: Sample[] }) {
  const [channel, setChannel] = useState<'rpm' | 'amps'>('rpm')
  const [held, setHeld] = useState<Sample[] | null>(null)
  const trace = held ?? samples
  const end = Math.max(8, trace.at(-1)?.time ?? 0)
  const [low, high] = channel === 'rpm' ? [0, 6000] : [-6, 6]
  const y = (v: number) => 54 - ((v - low) / (high - low)) * 46
  const points = trace
    .map((p) => `${(((p.time - end + 8) * 300) / 8).toFixed(1)},${y(p[channel]).toFixed(1)}`)
    .join(' ')
  return (
    <div className="scope">
      <div className="scope-head">
        <b>Strip recorder</b>
        <small>8 s window</small>
        <div className="scope-actions">
          <button type="button" aria-pressed={channel === 'rpm'} onClick={() => setChannel('rpm')}>
            Speed
          </button>
          <button type="button" aria-pressed={channel === 'amps'} onClick={() => setChannel('amps')}>
            Current
          </button>
          <button
            type="button"
            aria-pressed={held !== null}
            onClick={() => setHeld(held ? null : [...samples])}
          >
            {held ? 'Resume trace' : 'Hold trace'}
          </button>
        </div>
      </div>
      <div className="scope-plot">
        <div className="scope-scale">
          <small>
            {high} {channel === 'rpm' ? 'rpm' : 'A'}
          </small>
          <small>{low}</small>
        </div>
        <svg
          viewBox="0 0 300 60"
          preserveAspectRatio="none"
          role="img"
          aria-label={`${channel === 'rpm' ? 'Shaft speed' : 'Winding current'} during the last eight seconds`}
        >
          <path
            d="M0 8h300M0 31h300M0 54h300M75 4v50M150 4v50M225 4v50"
            stroke="#cfdedc"
            strokeWidth="0.7"
            fill="none"
          />
          <polyline
            points={points}
            fill="none"
            stroke={channel === 'rpm' ? '#006b73' : '#a75017'}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  )
}

type Props = {
  volts: number
  load: number
  drive?: DriveModel
  onAdjust: (step: -1 | 1) => void
  onLoad: (value: number) => void
  onExit?: () => void
}

export default function DriveBench({ volts, load, drive, onAdjust, onLoad, onExit }: Props) {
  const [powered, setPowered] = useState(true)
  const host = useRef<HTMLDivElement>(null)
  const trace = useMotorTrace(drive, powered, host)
  const rpm = trace.at(-1)?.rpm ?? 0
  const amps = drive ? armatureCurrent(drive, rpm, powered) : 0
  let status = 'Running'
  if (!drive) status = 'Updating model'
  else if (!powered) status = rpm > 0.5 ? 'Coasting' : 'Power off'
  else if (rpm < 0.5 && drive.equilibrium_rpm <= 0) status = volts > 0 ? 'Stalled' : 'At rest'
  else if (Math.abs(rpm - drive.equilibrium_rpm) > 5)
    status = rpm < drive.equilibrium_rpm ? 'Accelerating' : 'Slowing down'
  return (
    <div ref={host}>
      <Stage
        title={onExit ? '3D · Assembled motor' : '3D · Motor dynamometer'}
        view="circuit"
        hint="Increase the shaft load to brake the motor. Cut power to open the circuit and watch it coast. Shaft motion is shown at 1/60 speed."
        tools={
          <div className="drive-console">
            <div className="drive-controls">
              <button
                className="power-key"
                type="button"
                aria-pressed={powered}
                onClick={() => setPowered(!powered)}
              >
                <Power size={15} />
                {powered ? 'Cut power' : 'Apply power'}
              </button>
              <button type="button" disabled={volts <= 0} onClick={() => onAdjust(-1)}>
                − 0.5 V
              </button>
              <b>{volts.toFixed(1)} V</b>
              <button type="button" disabled={volts >= 12} onClick={() => onAdjust(1)}>
                + 0.5 V
              </button>
              {onExit && (
                <button type="button" onClick={onExit}>
                  Stop and edit build
                </button>
              )}
              <small className="drive-status" role="status">
                {status}
              </small>
            </div>
            <div className="drive-instruments">
              <label className="brake-setting">
                Shaft load <output>{load} mN·m</output>
                <input
                  aria-label="Shaft load"
                  type="range"
                  min={1}
                  max={120}
                  step={1}
                  value={load}
                  onChange={(e) => onLoad(+e.target.value)}
                />
              </label>
              <dl>
                <div>
                  <dt>Tachometer</dt>
                  <dd data-reading="rpm">
                    {drive ? Math.round(rpm) : '—'} <small>rpm</small>
                  </dd>
                </div>
                <div>
                  <dt>Winding current</dt>
                  <dd data-reading="amps">
                    {drive ? amps.toFixed(2) : '—'} <small>A</small>
                  </dd>
                </div>
                <div>
                  <dt>Back EMF</dt>
                  <dd>
                    {drive ? (rpm * drive.emf_v_per_rpm).toFixed(2) : '—'} <small>V</small>
                  </dd>
                </div>
              </dl>
            </div>
            <Scope samples={trace} />
            {drive && (
              <small className="drive-reference">
                Powered steady-state target: <b>{Math.max(0, drive.equilibrium_rpm).toFixed(1)} rpm</b>
              </small>
            )}
          </div>
        }
      >
        <group scale={1.23}>
          <MotorStand flywheel speed={drive ? (rpm * 2 * Math.PI) / 3600 : 0} />
        </group>
        <Dial setting={volts} unit="V" adjust={onAdjust} />
      </Stage>
    </div>
  )
}
