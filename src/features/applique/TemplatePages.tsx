import {
  layOutTemplates,
  type Size,
  type Template,
  type TemplatePage,
} from '../../domain/templates'

type TemplatePagesProps = { templates: Template[]; area: Size }

export function TemplatePages({ templates, area }: TemplatePagesProps) {
  const pages = layOutTemplates(templates, area)
  return (
    <ul className="flex gap-3 overflow-x-auto pb-2">
      {pages.map((page, index) => (
        <li key={index} className="w-44 shrink-0">
          <svg
            viewBox={`-0.2 -0.2 ${area.width + 0.4} ${area.height + 0.4}`}
            role="img"
            aria-label={`Template page ${index + 1}`}
            className="w-full rounded border border-ink/30 bg-white"
          >
            <PageTemplates page={page} />
          </svg>
          <p className="mt-1 text-center text-sm">
            {page.kind === 'tile'
              ? `Row ${page.tile.row + 1}, page ${page.tile.col + 1} of ${page.tile.cols}`
              : `Page ${index + 1}`}
          </p>
        </li>
      ))}
    </ul>
  )
}

function PageTemplates({ page }: { page: TemplatePage }) {
  const items =
    page.kind === 'pieces'
      ? page.items
      : [{ template: page.template, x: -page.tile.x, y: -page.tile.y }]
  return items.map(({ template, x, y }) => (
    <g key={template.number} transform={`translate(${x} ${y})`}>
      {template.runs.map(({ points, isCovered }, index) => (
        <polyline
          key={index}
          points={points.map((point) => `${point.x},${point.y}`).join(' ')}
          fill="none"
          stroke="#493A31"
          strokeWidth="1.2"
          strokeDasharray={isCovered ? '3 2' : undefined}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <text
        x={template.markAt.x}
        y={template.markAt.y}
        fontSize={Math.min(0.5, Math.max(0.15, template.markRoom))}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#493A31"
      >
        {template.number}
      </text>
    </g>
  ))
}
