import type { Plot, Point } from './lesson'

export default function ResultPlot({ plot }: { plot: Plot }) {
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
