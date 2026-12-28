type PanelTabsProps<T extends string> = {
  chosen: T
  tabs: { panel: T; label: string }[]
  onChoose: (panel: T) => void
}

export function PanelTabs<T extends string>({ chosen, tabs, onChoose }: PanelTabsProps<T>) {
  return (
    <div role="group" aria-label="Panel" className="flex border-b border-ink/20">
      {tabs.map(({ panel, label }) => (
        <button
          key={panel}
          type="button"
          aria-pressed={chosen === panel}
          className={`min-h-11 flex-auto border-b-3 px-1 font-heading text-xl font-bold ${chosen === panel ? 'border-rose' : 'border-transparent'}`}
          onClick={() => onChoose(panel)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
