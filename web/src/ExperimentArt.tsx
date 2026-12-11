import type { ModelBench } from './lesson'

export type ExperimentId = 'motor' | ModelBench

// All six plates share a drawing scale and line weight. Moving parts have their own SVG groups.
function Pendulum() {
  return (
    <>
      <path d="M48 171H252M64 176H239" className="art-construction" />
      <path d="M85 158V32H181V43H97V158" className="art-frame" />
      <path d="M82 159h19l8 9H72z" className="art-steel" />
      <path d="M98 107a89 89 0 0 0 143 0M171 43v108" className="art-guide" />
      <g className="art-swing">
        <path d="M171 43v84" className="art-wire" />
        <circle cx="171" cy="137" r="13" className="art-accent" />
        <path d="M164 133q1-4 6-5" className="art-glint" />
      </g>
      <circle cx="171" cy="43" r="5" className="art-steel" />
      <circle cx="171" cy="43" r="1.8" fill="currentColor" stroke="none" />
      <path d="M108 47h13m-7 0v76m-6 0h13" className="art-construction" />
      <text x="119" y="91">
        L
      </text>
    </>
  )
}

function wheel(teeth: number, radius: number) {
  const points: string[] = []
  for (let i = 0; i < teeth; i++)
    for (const [offset, scale] of [
      [-0.5, 0.88],
      [-0.32, 0.88],
      [-0.2, 1],
      [0.2, 1],
      [0.32, 0.88],
    ]) {
      const a = ((i + offset) * 2 * Math.PI) / teeth
      points.push(
        `${(Math.cos(a) * radius * scale).toFixed(2)},${(Math.sin(a) * radius * scale).toFixed(2)}`,
      )
    }
  return points.join(' ')
}
const smallWheel = wheel(12, 26),
  largeWheel = wheel(36, 70.5)
function Gears() {
  return (
    <>
      <path d="M42 159h215M79 152V97m87 56V96" className="art-construction" />
      <g transform="translate(173 90) rotate(5)">
        <g className="art-gear-out">
          <polygon points={largeWheel} className="art-tint" />
          {[0, 120, 240].map((angle) => (
            <g key={angle} transform={`rotate(${angle})`}>
              <path
                d="M-13-28q-2-6 3-17 3-6 9-6h6q8 0 10 8l4 15q0 5-5 5H-9q-4 0-4-5Z"
                className="art-paper"
              />
            </g>
          ))}
          <path d="M0-54v-8" className="art-index" />
          <circle r="11" className="art-steel" />
        </g>
      </g>
      <g transform="translate(84 90)">
        <g className="art-gear-in">
          <polygon points={smallWheel} className="art-accent" />
          <circle r="7" className="art-paper" />
          <path d="M0-12v-9" className="art-index" />
        </g>
      </g>
      <path d="M50 93q0-16 11-27m-8 1 8-1-1 8" className="art-wire" />
      <text x="56" y="144">
        12T
      </text>
      <text x="222" y="153">
        36T
      </text>
    </>
  )
}

function Bulb() {
  return (
    <>
      <ellipse cx="151" cy="165" rx="62" ry="6" className="art-shadow" />
      <g className="art-rays">
        <path d="M149 14V5m-50 35-9-7m109 8 9-8M91 78H76m130 0h15" />
      </g>
      <path
        d="M136 133c0-11-3-18-11-26-11-12-20-23-20-42 0-27 19-46 45-46s46 20 46 46c0 19-10 32-20 43-7 8-10 14-11 25z"
        className="art-glass"
      />
      <path d="M141 132l-10-52m27 52 11-52" className="art-wire" />
      <path d="M129 79q2-10 5 0t6 0 6 0 6 0 6 0 6 0 6 0" className="art-filament" />
      <path d="M133 131h34v18q-2 5-7 6h-20q-6-2-7-7z" className="art-steel" />
      <path d="M134 135l32-4m-32 11 32-5m-31 12 31-5" className="art-wire" />
      <path d="M141 155h18l-4 5h-10z" className="art-accent" />
      <path d="M116 61q1-19 17-27" className="art-glint" />
      <path d="M171 80h43l10-10" className="art-construction" />
      <text x="215" y="63">
        W
      </text>
    </>
  )
}

function Solar() {
  return (
    <>
      <g className="art-sun">
        <circle cx="73" cy="43" r="13" className="art-accent" />
        <path
          d="M73 20v-6m0 58v-6M50 43h-6m58 0h-6M57 27l-5-5m42 42-5-5M57 59l-5 5m42-42-5 5"
          className="art-wire"
        />
      </g>
      <path d="m91 59 20 22m-8-26 20 22m-7-27 20 22" className="art-beam" />
      <path d="M144 105v44l-24 10v4h73v-5l-32-10v-42" className="art-frame" />
      <path d="m153 108 37 24" className="art-wire" />
      <g transform="matrix(1 .16 -.45 .8 109 63)">
        <rect width="137" height="75" rx="2" className="art-steel" />
        {[0, 1, 2].map((row) =>
          [0, 1, 2, 3, 4, 5].map((col) => (
            <rect
              key={`${row}-${col}`}
              x={4 + col * 21.7}
              y={4 + row * 22.5}
              width="19"
              height="19.5"
              rx="2"
              className="art-cell"
            />
          )),
        )}
      </g>
      <path d="M74 165h155m-8-46 18 3m-11-12 11 12-14 4" className="art-construction" />
    </>
  )
}

function Motor() {
  return (
    <>
      <path d="M61 128v19h-8v9h145v-9h-9v-19" className="art-frame" />
      <path
        d="M84 49h93c17 0 29 18 29 41s-12 43-29 43H84c-16 0-29-19-29-43s13-41 29-41Z"
        className="art-tint"
      />
      <ellipse cx="177" cy="91" rx="28" ry="42" className="art-frame" />
      <ellipse cx="177" cy="91" rx="15" ry="24" className="art-steel" />
      <path d="M179 85h56q6 0 6 6t-6 6h-56z" className="art-steel" />
      <g transform="translate(236 91) scale(.62 1)">
        <circle r="6" className="art-steel" />
        <g className="art-motor-rotor">
          <path d="M0 0v-5" className="art-wire" />
        </g>
      </g>
      <rect x="76" y="64" width="74" height="48" rx="7" className="art-paper" />
      <rect x="88" y="75" width="52" height="25" rx="6" className="art-accent" />
      <g className="art-motor-windings">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <path key={n} d={`m${92 + n * 8} 78 3 19`} className="art-wire" />
        ))}
      </g>
      <path d="M232 72c15 0 21 11 19 22m-5-6 5 8 6-7" className="art-beam" />
      <path d="M74 118h72m-71 6h67M42 159h203" className="art-construction" />
    </>
  )
}

function Hydraulics() {
  return (
    <>
      <path d="M65 116v29h115v-27" fill="none" stroke="#718b98" strokeWidth="13" />
      <path d="M65 116v29h115v-27" fill="none" stroke="#a7d9e4" strokeWidth="8" />
      <path d="M48 89v39h34V89m71-6v45h59V83" className="art-glass" />
      <path d="M50 109h30v16H50zm105-7h55v23h-55z" fill="#80bccc" stroke="none" />
      <g className="art-plunger">
        <path d="M60 66h10v37H60zM50 100h30v9H50z" className="art-steel" />
        <rect x="41" y="58" width="48" height="10" rx="3" className="art-accent" />
      </g>
      <g className="art-ram">
        <path d="M174 68h16v31h-16zM155 96h55v8h-55z" className="art-steel" />
        <rect x="141" y="62" width="82" height="9" rx="2" className="art-frame" />
        <rect x="159" y="38" width="46" height="24" rx="3" className="art-tint" />
      </g>
      <path d="M99 65v29m-5-6 5 7 5-7m125-16V48m-5 6 5-7 5 7M36 157h195" className="art-construction" />
      <text x="96" y="134">
        P
      </text>
    </>
  )
}

const drawings = {
  pendulum: Pendulum,
  gears: Gears,
  bulb: Bulb,
  solar: Solar,
  motor: Motor,
  hydraulics: Hydraulics,
}
export default function ExperimentArt({ id }: { id: ExperimentId }) {
  const Drawing = drawings[id]
  return (
    <svg
      className="experiment-art"
      viewBox="0 0 300 185"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Drawing />
    </svg>
  )
}
