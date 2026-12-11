import { useId } from 'react'
import type { Circuit, Part, Plot, Point } from './lesson'

export function MotorFigure({ highlight }: { highlight?: Part }) {
  const id = useId().replaceAll(':', '')
  const colors = { housing: '#84cdd9', armature: '#eab78b', cap: '#b9a6ec' }
  const opacity = (part: Part) => (highlight && highlight !== part ? 0.44 : 1)
  return (
    <svg
      viewBox="0 0 460 224"
      role="img"
      aria-label="Cutaway motor: fixed housing, copper-wound armature, shaft and brush cap"
      className="motor-figure"
    >
      <defs>
        <pattern id={id} width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M18 0H0v18" fill="none" stroke="#213c4d" strokeWidth="0.7" />
        </pattern>
      </defs>
      <rect width="460" height="224" fill={`url(#${id})`} />
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M25 130 435 94" fill="none" stroke="#496478" strokeDasharray="4 6" />
        <g opacity={opacity('housing')} stroke={colors.housing} strokeWidth="1.6">
          <path
            d="m113 61 153-14c20-2 39 26 43 59s-8 64-27 68l-152 15c-24 1-44-27-48-62s9-62 31-66z"
            fill="#254351"
          />
          <ellipse cx="274" cy="111" rx="35" ry="64" transform="rotate(-7 274 111)" fill="#17303d" />
          <ellipse cx="274" cy="111" rx="25" ry="50" transform="rotate(-7 274 111)" fill="#0b1e2b" />
          <path d="m112 69 152-14m-154 111 144-14m-145 24 143-14" fill="none" opacity=".7" />
          <path d="m122 81 100-9 6 65-101 10z" fill="#0b1a24" />
        </g>
        <g opacity={opacity('armature')}>
          <path d="m100 124 238-22" stroke="#a4b9bd" strokeWidth="8" />
          <path d="m138 91 67-6 6 47-68 7z" fill="#815538" stroke={colors.armature} strokeWidth="2" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <path
              key={i}
              d={`m${139 + i * 7} ${93 - i * 0.7} 6 43`}
              fill="none"
              stroke="#f4bc8a"
              strokeWidth="2.2"
            />
          ))}
          <path d="m311 100 27-3 1 10-27 2z" fill="#d3dfe0" stroke="#93adb4" />
        </g>
        <g opacity={opacity('cap')} stroke={colors.cap} strokeWidth="1.5">
          <path
            d="m69 83 13-2c12-1 23 20 26 46s-2 47-15 49l-12 1c-12 0-24-20-26-46-3-26 3-47 14-48z"
            fill="#39405a"
          />
          <ellipse cx="74" cy="130" rx="18" ry="47" transform="rotate(-7 74 130)" fill="#283347" />
          <path d="m54 114-14 1 1 7 14-1m2 18-14 1 1 7 14-1" fill="#ac986f" stroke="#dcbd82" />
        </g>
        <g fill="none" stroke="#7bcdd6" strokeWidth="1">
          <path d="M176 58V36h41" />
          <path d="m329 104 18 23h50" />
        </g>
        <g fill="#b9d7dd" fontFamily="monospace" fontSize="8.5">
          <text x="221" y="39">
            HOUSING
          </text>
          <text x="353" y="121">
            SHAFT
          </text>
          <text x="25" y="206">
            FIG. 01 / BRUSHED DC MOTOR
          </text>
        </g>
      </g>
    </svg>
  )
}

export function CircuitFigure({ circuit, lit }: { circuit: Circuit; lit: boolean }) {
  const [a, b, c] = circuit.links
  return (
    <svg
      viewBox="0 0 400 190"
      role="img"
      aria-label={`Series circuit, ${circuit.links.filter(Boolean).length} of 3 wires connected; LED ${circuit.forward ? 'forward' : 'reversed'}`}
    >
      <g fill="none" stroke="#8bcbdc" strokeWidth="2.8" strokeLinejoin="round">
        <path d="M56 82V48h26 M108 48h40 M211 48h30 M268 48h66v37 M334 115v37H214 M185 152H56v-47" />
        <path
          d={`M82 48${a ? 'h26' : 'l20 -16'} M241 48${b ? 'h27' : 'l20 -16'} M185 152${c ? 'h29' : 'l21 -15'}`}
          stroke="#e7b77d"
        />
        <path d="m148 48 6-8 9 16 9-16 9 16 9-16 9 16 6-8h6" />
        <path d="M38 82h36 M46 105h20" stroke="#96e1c5" strokeWidth="4" />
        <g
          transform={circuit.forward ? undefined : 'rotate(180 334 100)'}
          stroke={lit ? '#85f4bd' : '#b3c3cf'}
        >
          <path d="m322 85 24 0-12 25z" fill={lit ? '#39704e' : '#223341'} />
          <path d="M321 111h26 M334 111v4" />
        </g>
        {[82, 108, 241, 268].map((x) => (
          <circle key={x} cx={x} cy="48" r="2.5" fill="#132636" />
        ))}
        <circle cx="185" cy="152" r="2.5" />
        <circle cx="214" cy="152" r="2.5" />
      </g>
      <g fill="#cadde6" fontFamily="monospace" fontSize="12">
        <text x="12" y="100">
          {circuit.volts} V
        </text>
        <text x="157" y="28">
          {circuit.ohms} Ω
        </text>
        <text x="351" y="103">
          LED
        </text>
        <text x="121" y="179">
          SERIES LOOP
        </text>
      </g>
    </svg>
  )
}

export function ResultPlot({ plot }: { plot: Plot }) {
  const minX = plot.points[0][0]
  const maxX = plot.points[plot.points.length - 1][0]
  const maxY = Math.max(1, ...plot.points.map((p) => p[1]))
  const px = (x: number) => 44 + ((x - minX) / (maxX - minX)) * 304
  const py = (y: number) => 130 - (y / maxY) * 92
  const pos = ([x, y]: Point) => `${px(x)},${py(y)}`
  return (
    <figure className="plot">
      <svg
        viewBox="0 0 380 172"
        role="img"
        aria-label={`${plot.y_label} against ${plot.x_label}: reference ${plot.baseline.join(', ')}, trial ${plot.trial.join(', ')}`}
      >
        <g fill="none" stroke="#38505f">
          <path d="M44 37v93h304" />
          <path strokeDasharray="3 4" d="M44 84h304M44 38h304" />
        </g>
        <polyline
          points={plot.points.map(pos).join(' ')}
          fill="none"
          stroke="#70dbe7"
          strokeWidth="2.5"
        />
        <circle
          cx={px(plot.baseline[0])}
          cy={py(plot.baseline[1])}
          r="6"
          stroke="#b9a6ef"
          strokeWidth="2"
          fill="#162a3a"
        />
        <circle cx={px(plot.trial[0])} cy={py(plot.trial[1])} r="4" fill="#79e8b9" />
        <g fill="#adc5d3" fontSize="11">
          <text x="8" y="16">
            {plot.y_label}
          </text>
          <text x="36" y="42" textAnchor="end">
            {Math.round(maxY)}
          </text>
          <text x="35" y="134" textAnchor="end">
            0
          </text>
          <text x="44" y="147">
            {minX}
          </text>
          <text x="348" y="147" textAnchor="end">
            {maxX}
          </text>
          <text x="190" y="164" textAnchor="middle">
            {plot.x_label}
          </text>
        </g>
      </svg>
      <figcaption>
        <span className="legend-dot reference" /> Reference <span className="legend-dot trial" /> Trial
      </figcaption>
    </figure>
  )
}
