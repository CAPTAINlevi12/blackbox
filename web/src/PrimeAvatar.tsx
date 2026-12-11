import { Fragment, type CSSProperties, type ReactNode } from 'react'
import './prime-avatar.css'

export type Gesture = 'wave' | 'nod' | 'point'
type XYZ = [number, number, number]
const paint = { blue: '#356ec1', red: '#dc484b', silver: '#bed0da', joint: '#34465e' }

// Parts are centered on their joint, with positive Z facing the learner.
function Armor({ at, size, color, children }: {
  at: XYZ
  size: XYZ
  color: keyof typeof paint
  children?: ReactNode
}) {
  const [x, y, z] = at
  const [width, height, depth] = size
  const style = {
    left: x - width / 2,
    top: y - height / 2,
    width,
    height,
    transform: `translateZ(${z}px)`,
    '--depth': `${depth}px`,
    '--paint': paint[color],
  } as CSSProperties
  return (
    <span className="prime-armor" style={style}>
      <span className="prime-front">{children}</span>
      <span className="prime-back" />
      <span className="prime-left" />
      <span className="prime-right" />
      <span className="prime-top" />
      <span className="prime-bottom" />
    </span>
  )
}

function Helmet() {
  return (
    <span className="prime-neck">
      <span className="prime-head">
        <Armor at={[0, -9, 0]} size={[24, 19, 16]} color="blue">
          <svg viewBox="0 0 24 19" aria-hidden="true">
            <path fill="#24487b" d="M0 0h24v4l-8 3h-8L0 4z" />
            <path fill="#8eb6e0" d="M9 0h6l-1 5-2 2-2-2z" />
            <path fill="#16273e" d="M2 5l10 2 10-2-2 8H4z" />
            <g className="prime-optics" fill="#8dffff">
              <path d="M3 7l7 1.5-1 2L4 10zM21 7l-7 1.5 1 2 5-.5z" />
            </g>
            <path fill="#aabfce" d="M3 12l9-3 9 3-4 5.5-5 1.5-5-1.5z" />
            <path fill="#e7f1f5" d="M3 12l9-3v10l-5-1.5z" />
            <path fill="#829bb1" d="M12 9l9 3-4 5.5z" />
          </svg>
        </Armor>
        <Armor at={[0, -19, 0]} size={[6, 4, 14]} color="blue" />
        {[-1, 1].map((side) => (
          <Fragment key={side}>
            <Armor at={[side * 12, -8, -1]} size={[4, 12, 12]} color="blue" />
            <Armor at={[side * 12, -18, -2]} size={[2.5, 14, 5]} color="blue" />
          </Fragment>
        ))}
      </span>
    </span>
  )
}

export default function PrimeAvatar({ gesture, listening = false }: {
  gesture?: Gesture
  listening?: boolean
}) {
  return (
    <span className="prime-avatar" data-gesture={gesture} data-listening={listening} aria-hidden="true">
      <span className="prime-rig">
        <Helmet />
        <Armor at={[0, -2, 0]} size={[32, 17, 15]} color="red">
          <svg viewBox="0 0 32 17" aria-hidden="true">
            <path fill="#163852" d="M2 2h13v11L2 11zm15 0h13v9l-13 2z" />
            <path fill="#75c7e2" d="M3 3h11v8L3 9.5zm15 0h11v6.5L18 11z" />
            <path fill="#d5f6ff" d="M8 3h4l-6 7-3-.5zm16 0h4l-6 7.4-4 .6z" />
            <path fill="#ffd28b" d="M1 13h4v2H1zm26 0h4v2h-4z" />
          </svg>
        </Armor>
        <Armor at={[0, 8, 1]} size={[26, 6, 14]} color="silver">
          <span className="prime-grille" />
        </Armor>
        <Armor at={[0, 13, 0]} size={[21, 5, 11]} color="joint" />
        {[-1, 1].map((side) => (
          <Fragment key={side}>
            <Armor at={[side * 18, -13, -5]} size={[3.5, 20, 4]} color="silver" />
            <span
              className={side < 0 ? 'prime-arm prime-wave-arm' : 'prime-arm'}
              style={{ left: side * 21 }}
            >
              <Armor at={[0, 0, 0]} size={[10, 10, 13]} color="red" />
              <Armor at={[0, 9, 1]} size={[8, 11, 10]} color="red" />
              <Armor at={[0, 17, 2]} size={[7, 6, 9]} color="blue" />
            </span>
            <Armor at={[side * 7, 17, 0]} size={[9, 7, 9]} color="silver" />
            <Armor at={[side * 8, 25, 0]} size={[10, 13, 11]} color="blue">
              <svg viewBox="0 0 10 13" aria-hidden="true">
                <path fill="#234b83" d="M2 3h6v1H2zm0 3h6v1H2zm0 3h6v1H2z" />
              </svg>
            </Armor>
            <Armor at={[side * 8, 32, 2]} size={[12, 5, 15]} color="blue" />
          </Fragment>
        ))}
      </span>
    </span>
  )
}
