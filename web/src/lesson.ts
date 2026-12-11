import { Blocks, Camera, FlaskConical, Lightbulb, Search, SlidersHorizontal, Sun } from 'lucide-react'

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
    name: 'Electric bulb',
    icon: Lightbulb,
    rating: '6 V / 3 W',
    description: 'Follow a tungsten filament from cold start to white heat.',
  },
  solar: {
    name: 'Solar panel',
    icon: Sun,
    rating: '100 W DC',
    description: 'Tilt the panel into the beam and test what limits its output.',
  },
} as const
export type ModelBench = keyof typeof modelBenches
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
  progress: Progress
  evidence: Evidence[]
  gemini: boolean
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
    headers: value === undefined ? {} : { 'Content-Type': binary ? value.type : 'application/json' },
    body: value === undefined ? undefined : binary ? value : JSON.stringify(value),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    if (response.status === 401)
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
