import { useRef } from 'react'
import { ArrowLeft, ArrowRight, Expand, X } from 'lucide-react'
import type { Module, Part } from './lesson'
import { partIds } from './simulation/types'

const motorCredit = {
  author: 'Dcaldero8983',
  license: 'CC BY-SA 3.0',
  terms: 'https://creativecommons.org/licenses/by-sa/3.0/',
  source: 'https://commons.wikimedia.org/wiki/File:DC_Motor.jpg',
}
const insideCredit = {
  author: 'Dale Mahalko',
  license: 'CC BY-SA 3.0',
  terms: 'https://creativecommons.org/licenses/by-sa/3.0/',
  source:
    'https://commons.wikimedia.org/wiki/File:Tiny_motor_windings_-_commutator_-_brushes_in_Zip_Zaps_toy_R-C_car.jpg',
}
const probeCredit = {
  author: 'Zeroping',
  license: 'CC BY 4.0',
  terms: 'https://creativecommons.org/licenses/by/4.0/',
  source: 'https://commons.wikimedia.org/wiki/File:Multimeter_probes_on_breadboard.jpg',
}

const plates = {
  housing: {
    file: 'motor-housing',
    title: 'The closed housing',
    alt: 'A silver DC motor with an exposed terminal at one end and a steel shaft at the other.',
    note: 'The steel can hides the magnets. Use the terminal and the protruding shaft to orient the cutaway.',
    credit: motorCredit,
    change: 'Resized',
    width: 960,
    height: 704,
  },
  armature: {
    file: 'armature',
    title: 'The copper windings',
    alt: 'Copper wire wound around the armature of a disassembled miniature motor, beside a ruler.',
    note: 'Follow the copper wire around the rotor. The coil and shaft turn together inside the fixed housing.',
    credit: insideCredit,
    change: 'Detail crop',
    width: 780,
    height: 585,
  },
  cap: {
    file: 'brush-cap',
    title: 'Inside the brush cap',
    alt: 'Two spring-metal brush contacts on the inside of a red motor end cap.',
    note: 'These spring contacts stay in the end cap. They press against the commutator as the armature turns.',
    credit: insideCredit,
    change: 'Detail crop',
    width: 552,
    height: 525,
  },
  build: {
    file: 'open-motor',
    title: 'Before reassembly',
    alt: 'A copper-wound rotor and detached brush cap from a miniature DC motor, placed side by side.',
    note: 'The cap is stationary; the windings rotate. Check which part supports the shaft before closing your assembly.',
    credit: insideCredit,
    change: 'Resized',
    width: 960,
    height: 563,
  },
  bench: {
    file: 'circuit-probes',
    title: 'Two points, one reading',
    alt: 'Red and black multimeter probes on a breadboard beside a resistor and a red LED.',
    note: 'The meter measures between the two probe tips. Move one probe in the virtual lab and compare the reading.',
    credit: probeCredit,
    change: 'Resized',
    width: 960,
    height: 720,
  },
  predict: {
    file: 'motor-housing',
    title: 'Watch the output shaft',
    alt: 'The steel output shaft projecting from the housing of a small DC motor.',
    note: 'The shaft is the mechanical output. Compare its speed before and after changing the voltage or brake load.',
    credit: motorCredit,
    change: 'Resized',
    width: 960,
    height: 704,
  },
  fault: {
    file: 'circuit-probes',
    title: 'Trace the current path',
    alt: 'Two test probes making contact with a physical breadboard circuit.',
    note: 'A probe reads only at its point of contact. In the motor case, compare the live readings with the power-off tests on each lead.',
    credit: probeCredit,
    change: 'Resized',
    width: 960,
    height: 720,
  },
} as const
const otherPlates = {
  lab: 'bench',
  construct: 'build',
  'what-if': 'predict',
  investigate: 'fault',
} as const

export default function ReferencePhoto({
  module,
  part,
  onSelect,
}: {
  module: Module
  part: Part
  onSelect: (next: Part) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const plate = plates[module === 'explore' ? part : otherPlates[module]]
  const index = partIds.indexOf(part)
  const src = `/specimens/${plate.file}.webp`
  const credit = (
    <small className="photo-credit">
      <a href={plate.credit.source} target="_blank" rel="noreferrer">
        {plate.credit.author}
      </a>{' '}
      ·{' '}
      <a href={plate.credit.terms} target="_blank" rel="noreferrer">
        {plate.credit.license}
      </a>{' '}
      · {plate.change}, WebP
    </small>
  )
  return (
    <figure className="bench-photograph">
      <div className="photo-heading">
        <span>Reference photograph</span>
        {module === 'explore' && (
          <div className="photo-pager">
            <button
              type="button"
              aria-label="Previous component photo"
              onClick={() => onSelect(partIds[(index + partIds.length - 1) % partIds.length])}
            >
              <ArrowLeft size={14} />
            </button>
            <small>
              {index + 1} / {partIds.length}
            </small>
            <button
              type="button"
              aria-label="Next component photo"
              onClick={() => onSelect(partIds[(index + 1) % partIds.length])}
            >
              <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
      <button
        type="button"
        className="photo-window"
        onClick={() => dialog.current?.showModal()}
        aria-label={`Enlarge photograph: ${plate.title}`}
      >
        <img
          key={src}
          src={src}
          alt={plate.alt}
          width={plate.width}
          height={plate.height}
          loading="lazy"
          className={plate.file === 'motor-housing' ? 'whole-motor' : ''}
        />
        <span className="photo-enlarge">
          <Expand size={16} />
        </span>
      </button>
      <figcaption>
        <div aria-live="polite" aria-atomic="true">
          <div key={plate.file + module} className="photo-caption">
            <h2>{plate.title}</h2>
            <p>{plate.note}</p>
          </div>
        </div>
        {credit}
      </figcaption>
      <dialog
        ref={dialog}
        className="specimen-dialog"
        aria-label={`Reference photograph: ${plate.title}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close()
        }}
      >
        <div className="specimen-lightbox">
          <div>
            <strong>{plate.title}</strong>
            <button type="button" aria-label="Close photograph" onClick={() => dialog.current?.close()}>
              <X size={19} />
            </button>
          </div>
          <img src={src} alt={plate.alt} width={plate.width} height={plate.height} loading="lazy" />
          <p>{plate.note}</p>
          {credit}
        </div>
      </dialog>
    </figure>
  )
}
