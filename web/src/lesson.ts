import {
  Blocks,
  Camera,
  FlaskConical,
  Lightbulb,
  Search,
  SlidersHorizontal,
  Sun,
  Timer,
  Cog,
  MoveVertical,
} from 'lucide-react'

export const modules = {
  explore: {
    name: 'Explore',
    verb: 'Observe',
    icon: Camera,
    color: '#006c70',
    title: 'Look inside a DC motor',
    intro: 'Inspect the reference motor and identify the interaction that makes the shaft turn.',
  },
  lab: {
    name: 'Lab',
    verb: 'Experiment',
    icon: FlaskConical,
    color: '#17618a',
    title: 'Close the circuit',
    intro: 'Connect a series LED circuit and tune its current to the 5–15 mA operating range.',
  },
  construct: {
    name: 'Construct',
    verb: 'Build',
    icon: Blocks,
    color: '#375b92',
    title: 'Assemble the motor',
    intro: 'Fit the three components into their stations and align the armature with the shaft axis.',
  },
  'what-if': {
    name: 'What If?',
    verb: 'Predict',
    icon: SlidersHorizontal,
    color: '#6a5095',
    title: 'Change one condition',
    intro: 'Make a prediction, run a model, and compare the new reading with the reference.',
  },
  investigate: {
    name: 'Investigate',
    verb: 'Diagnose',
    icon: Search,
    color: '#775081',
    title: 'The motor stopped mid-test',
    intro:
      'Review a controlled set of readings. Locate the fault and cite the evidence that supports it.',
  },
} as const

export type Module = keyof typeof modules
export const modelBenches = {
  bulb: {
    subject: '02 · Thermal emission',
    name: 'Electric bulb',
    icon: Lightbulb,
    rating: '6 V / 3 W',
    description:
      'Why does a cold bulb draw so much current? Record its first five seconds, then watch what happens after power is removed.',
  },
  solar: {
    subject: '03 · Photovoltaics',
    name: 'Solar panel',
    icon: Sun,
    rating: '100 W DC',
    description:
      'Aim a 100 W panel at a direct beam, then change the light filter and cell temperature. Measure the available DC power.',
  },
  pendulum: {
    name: 'Pendulum',
    icon: Timer,
    rating: 'Length, gravity and period',
    subject: '04 · Oscillation',
    description:
      'Pull the bob aside and release it. Compare the swing on Earth, the Moon and Mars, or double the bob mass and measure what changes.',
  },
  gears: {
    name: 'Gear train',
    icon: Cog,
    rating: 'Speed, torque and direction',
    subject: '05 · Transmission',
    description:
      'Swap the input and output gears, then fit an idler. Follow a marked tooth to see where speed is traded for torque.',
  },
  hydraulics: {
    name: 'Hydraulic lift',
    icon: MoveVertical,
    rating: 'Pressure, force and travel',
    subject: '06 · Fluid mechanics',
    description:
      'Choose the two piston sizes and apply a pump stroke. Find the effort needed to raise the load, then measure how far the platform moves.',
  },
} as const
export type ModelBench = keyof typeof modelBenches
export type Page = 'overview' | Module | ModelBench
export const modelIds = Object.keys(modelBenches) as ModelBench[]
export function isModel(id: string): id is ModelBench {
  return Object.hasOwn(modelBenches, id)
}
export function pageName(page: Page) {
  if (page === 'overview') return 'Overview'
  return isModel(page) ? modelBenches[page].name : modules[page].name
}

export type BulbSettings = { volts: number; event: 'switch-on' | 'switch-off' }
export type SolarSettings = {
  irradiance: number
  elevation: number
  tilt: number
  shade: number
  cell_c: number
}
export type BulbReading = {
  time: number
  kelvin: number
  ohms: number
  amps: number
  watts: number
  glow: number
}
export type SolarReading = {
  incidence: number
  plane: number
  effective: number
  watts: number
  curve: Point[]
}
export type BulbTrial = BulbSettings & { module: 'bulb'; sample: number }
export type SolarTrial = SolarSettings & { module: 'solar' }
export type PendulumSettings = {
  length_m: number
  mass_g: number
  angle_deg: number
  world: 'earth' | 'moon' | 'mars'
}
export type GearSettings = {
  driver: 12 | 18 | 24
  driven: 18 | 24 | 36 | 48
  rpm: number
  torque_nm: number
  idler: boolean
}
export type LiftSettings = {
  input_cm2: 2 | 4 | 6
  ram_cm2: 12 | 20 | 32
  effort_n: number
  load_kg: number
  volume_ml: number
}
export type PendulumReading = {
  period_s: number | null
  small_period_s: number
  peak_m_s: number
  energy_j: number
  gravity: number
  angles: number[]
}
export type GearReading = {
  ratio: number
  output_rpm: number
  output_torque_nm: number
  power_w: number
}
export type LiftReading = {
  ratio: number
  available_kpa: number
  required_n: number
  capacity_n: number
  height_mm: number
  next_volume_ml: number
  stroke_ml: number
  status: string
}
export const route: Module[] = ['explore', 'lab', 'construct', 'what-if', 'investigate']
export type Part = 'housing' | 'armature' | 'cap'
export type Slots = [Part | null, Part | null, Part | null]
export type Principle = 'electromagnetism' | 'gravity' | 'thermal expansion'
export type EvidenceId = 'supply' | 'current' | 'lead-a' | 'lead-b'
export type Direction = 'rise' | 'fall' | 'same'
export type Circuit = {
  module: 'lab'
  volts: number
  ohms: number
  links: [boolean, boolean, boolean]
  forward: boolean
}
export type Assembly = { module: 'construct'; slots: Slots; shaft_angle: 0 | 90 }
export type Prediction = {
  module: 'what-if'
  model: 'motor' | 'resistor'
  setting: number
  load_mnm?: number
  prediction: Direction
  lab_run: string | null
}
export type Terminal = 'positive' | 'resistor-in' | 'resistor-out' | 'led-in' | 'led-out' | 'negative'
export type Diagnosis = {
  module: 'investigate'
  cause: 'lead-a-open' | 'dead-supply' | 'jammed-shaft'
  evidence: EvidenceId[]
}
export type Activity =
  | { module: 'explore'; principle: Principle }
  | Circuit
  | Assembly
  | Prediction
  | Diagnosis
  | BulbTrial
  | SolarTrial
  | (PendulumSettings & { module: 'pendulum' })
  | (GearSettings & { module: 'gears' })
  | (LiftSettings & { module: 'hydraulics' })
export type Point = [number, number]
export interface Plot {
  x_label: string
  y_label: string
  points: Point[]
  baseline: Point
  trial: Point
}
export interface Result {
  passed: boolean
  headline: string
  detail: string
  readings: Record<string, string>
  plot: Plot | null
}
export interface Attempt {
  id: string
  inputs: Activity
  result: Result
  recorded_at: string
}
export interface Progress {
  completed: Partial<Record<Module, Attempt>>
  latest: Partial<Record<Module, Attempt>>
  models: Partial<Record<ModelBench, Attempt>>
  history: Attempt[]
  total: number
}
export interface Evidence {
  id: EvidenceId
  name: string
  reading: string
  note: string
}
export interface Session {
  user: AccountUser | null
  profile: string
  progress: Progress
  evidence: Evidence[]
  gemini: boolean
}
export interface AccountUser {
  email: string
  name: string
  verified: boolean
}

let activeProfile: string | undefined
export function setActiveProfile(profile: string | undefined) {
  activeProfile = profile
}

export async function openWorkspace(signal: AbortSignal): Promise<Session> {
  const open = () => post<Session>('session', undefined, signal)
  return await (navigator.locks ? navigator.locks.request('blackbox-profile', open) : open())
}
export interface TrialProps {
  session: Session
  busy: boolean
  save: (activity: Activity) => void
}

export async function post<T>(path: string, value?: unknown, signal?: AbortSignal): Promise<T> {
  const binary = value instanceof Blob
  const response = await fetch(`/api/${path}`, {
    method: 'POST',
    credentials: 'same-origin',
    signal,
    headers: {
      ...(value === undefined ? {} : { 'Content-Type': binary ? value.type : 'application/json' }),
      ...(activeProfile &&
      (path === 'attempts' ||
        path === 'feedback' ||
        path.startsWith('hints/') ||
        path === 'explore/image')
        ? { 'X-Blackbox-Profile': activeProfile }
        : {}),
    },
    body: value === undefined ? undefined : binary ? value : JSON.stringify(value),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    if (response.status === 401 && !path.startsWith('auth/'))
      throw new Error('Your learner session has expired. Reload this page to start again.')
    throw new Error(
      typeof error.detail === 'string'
        ? error.detail
        : `The workbench could not complete the request (${response.status}).`,
    )
  }
  return response.json()
}

export function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something interrupted the request. Please try again.'
}
