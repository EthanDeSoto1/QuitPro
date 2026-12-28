import { isDark } from '../domain/colors'
import type { DiagramFrame, DiagramShape } from '../domain/diagrams'
import type { SlotId } from '../domain/types'

type DiagramProps = {
  frame: DiagramFrame
  colors: ReadonlyMap<SlotId, string>
  className?: string
  label?: string
}

const ink = '#493A31'

function shapePath({ points, holes = [] }: DiagramShape): string {
  return [points, ...holes]
    .map((ring) => `M${ring.map(({ x, y }) => `${x} ${y}`).join('L')}Z`)
    .join('')
}

export function Diagram({ frame, colors, className = '', label }: DiagramProps) {
  const { width, height, shapes, lines, labels, outlines } = frame
  const margin = Math.max(width, height) * 0.02
  return (
    <svg
      viewBox={`${-margin} ${-margin} ${width + margin * 2} ${height + margin * 2}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={className}
    >
      <g stroke={ink} strokeOpacity="0.7" strokeLinejoin="round">
        {shapes.map((shape, index) => (
          <path
            key={index}
            d={shapePath(shape)}
            fillRule="evenodd"
            fill={colors.get(shape.slotId)}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      {lines.map(({ from, to, kind }, index) => {
        const path = `M${from.x} ${from.y}L${to.x} ${to.y}`
        return (
          <g key={index} fill="none">
            <path d={path} stroke="white" strokeWidth="4" vectorEffect="non-scaling-stroke" />
            <path
              d={path}
              stroke={ink}
              strokeWidth="1.8"
              strokeDasharray={kind === 'sew' ? '5 3' : undefined}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        )
      })}
      {outlines.map((outline, index) => (
        <rect
          key={index}
          {...outline}
          fill="none"
          stroke={ink}
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {labels.map(({ text, slotId, center, size }, index) => (
        <text
          key={index}
          x={center.x}
          y={center.y}
          fontSize={size}
          fontWeight="700"
          textAnchor="middle"
          dominantBaseline="central"
          fill={isDark(colors.get(slotId) ?? '#FFFFFF') ? 'white' : ink}
        >
          {text}
        </text>
      ))}
    </svg>
  )
}
