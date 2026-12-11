import type {
  BulbReading,
  Circuit,
  EvidenceId,
  Part,
  Slots,
  SolarSettings,
  Terminal,
  PendulumSettings,
  PendulumReading,
  GearSettings,
  GearReading,
  LiftSettings,
  LiftReading,
} from '../lesson'

export const parts = {
  housing: {
    name: 'Magnet housing',
    detail:
      'The fixed housing holds two permanent magnets. Their field crosses the gap around the armature.',
  },
  armature: {
    name: 'Armature',
    detail:
      'The copper-wound rotor turns with the steel shaft. Current in its coils interacts with the magnetic field.',
  },
  cap: {
    name: 'Brush cap',
    detail:
      'The stationary brushes contact the segmented commutator, switching current between windings as the shaft turns.',
  },
} as const
export const partIds: Part[] = ['housing', 'armature', 'cap']
export const stations = ['Field frame', 'Rotating core', 'End closure']
export const terminals: Record<Terminal, string> = {
  positive: 'Supply +',
  'resistor-in': 'R1 left',
  'resistor-out': 'R1 right',
  'led-in': 'LED left',
  'led-out': 'LED right',
  negative: 'Supply −',
}

export interface DriveModel {
  volts: number
  equilibrium_rpm: number
  time_constant_s: number
  coast_rpm_s: number
  ohms: number
  emf_v_per_rpm: number
}
export interface ModelPreview {
  value: number
  unit: string
  drive?: DriveModel
}
export interface ProbePair {
  red: Terminal
  black: Terminal
}

export type SimulationProps =
  | {
      kind: 'pendulum'
      settings: PendulumSettings
      reading?: PendulumReading
      running: boolean
      onPull: (angle: number) => void
      onRelease: () => void
      onStop: () => void
    }
  | {
      kind: 'gears'
      settings: GearSettings
      reading?: GearReading
      running: boolean
      steps: number
      onStep: () => void
      onToggle: () => void
      onIdler: () => void
    }
  | {
      kind: 'hydraulics'
      settings: LiftSettings
      reading?: LiftReading
      onPump: () => void
      onDrain: () => void
    }
  | {
      kind: 'bulb'
      volts: number
      powered: boolean
      reading: BulbReading | null
      glass: boolean
      onPower: () => void
      onPart: (part: 'filament' | 'glass' | 'base') => void
    }
  | {
      kind: 'solar'
      settings: SolarSettings
      watts: number | null
      onTilt: (value: number) => void
      onAlign: () => void
      onPart: (part: 'cells' | 'frame' | 'junction') => void
    }
  | { kind: 'overview' }
  | { kind: 'explore'; selected: Part; onSelect: (part: Part) => void }
  | {
      kind: 'construct'
      slots: Slots
      angle: 0 | 90
      held: Part | null
      onSelect: (part: Part) => void
      onPlace: (part: Part, index: number) => void
      onRemove: (part: Part) => void
      onRotate: () => void
      running: boolean
      testVolts: number
      onStop: () => void
    }
  | {
      kind: 'lab'
      circuit: Circuit
      current: number
      onWire: (index: number) => void
      onFlip: () => void
      probes: ProbePair | null
      onContact: (terminal: Terminal) => void
    }
  | {
      kind: 'what-if'
      model: 'motor' | 'resistor'
      setting: number
      value: number | null
      drive?: DriveModel
      load: number
      onLoad: (load: number) => void
      onAdjust: (direction: -1 | 1) => void
    }
  | {
      kind: 'investigate'
      isolated: boolean
      active: EvidenceId | null
      reading: string
      onProbe: (probe: EvidenceId) => void
    }
