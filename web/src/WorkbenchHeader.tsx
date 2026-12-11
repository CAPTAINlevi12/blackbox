import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { BookOpen, Check, ChevronDown, Compass, Layers3, Pause, Play } from 'lucide-react'
import { modelBenches, modules, route, type ModelBench, type Module, type Progress } from './lesson'
import type { MotionPreference } from './motion'

function BenchLinks({ page }: { page: Module | ModelBench }) {
  return (
    <>
      {(Object.keys(modelBenches) as ModelBench[]).map((id) => {
        const bench = modelBenches[id],
          Icon = bench.icon
        return (
          <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}>
            <Icon size={16} />
            {bench.name}
          </a>
        )
      })}
    </>
  )
}

export default function WorkbenchHeader({
  page,
  progress,
  motion,
}: {
  page: Module | ModelBench
  progress?: Progress
  motion: MotionPreference
}) {
  const menu = useRef<HTMLDetailsElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const index = route.findIndex((id) => id === page)
  const completed = Object.keys(progress?.completed ?? {}).length

  useLayoutEffect(() => {
    if (menu.current) menu.current.open = false
    const area = strip.current
    if (!area) return
    function showCurrent() {
      const tab = area?.querySelector<HTMLAnchorElement>('[aria-current="page"]')
      if (!area || !tab) return
      const a = area.getBoundingClientRect(),
        b = tab.getBoundingClientRect()
      if (b.left < a.left) area.scrollLeft += b.left - a.left
      else if (b.right > a.right) area.scrollLeft += b.right - a.right
    }
    showCurrent()
    const resize = new ResizeObserver(showCurrent)
    resize.observe(area)
    return () => resize.disconnect()
  }, [page])

  useEffect(() => {
    function outside(e: Event) {
      const el = menu.current
      if (el?.open && e.target instanceof Node && !el.contains(e.target)) el.open = false
    }
    function escape(e: KeyboardEvent) {
      const el = menu.current
      if (e.key === 'Escape' && el?.open) {
        el.open = false
        el.querySelector('summary')?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  return (
    <header className="workbench-header">
      <nav aria-label="Workspace navigation">
        <div className="bench-masthead workbench-width">
          <a className="brand" href="#overview" aria-label="BLACKBOX overview">
            <img src="/cube.svg" alt="" />
            BLACKBOX
          </a>
          <span className="masthead-edition">Learning studio</span>
          <div className="inline-benches" role="group" aria-label="Model benches">
            <BenchLinks page={page} />
          </div>
          <div className="bench-utilities">
            <a href="#overview" aria-label="Overview">
              <Compass size={16} />
              <span>Overview</span>
            </a>
            <details ref={menu} className="bench-picker">
              <summary aria-label="Model benches">
                <Layers3 size={16} />
                <span>Benches</span>
                <ChevronDown className="picker-chevron" size={14} />
              </summary>
              <div
                className="bench-picker-list"
                onClick={(e) => {
                  if ((e.target as Element).closest('a') && menu.current) menu.current.open = false
                }}
              >
                <a href="#explore">
                  <Layers3 size={17} />
                  DC motor
                </a>
                <BenchLinks page={page} />
              </div>
            </details>
            <a href="#notebook" aria-label="Notebook">
              <BookOpen size={16} />
              <span>Notebook</span>
            </a>
            <button
              type="button"
              className="bench-motion"
              disabled={motion.reduced}
              onClick={motion.toggle}
              aria-label={
                motion.reduced
                  ? 'Motion off: reduced motion preference'
                  : motion.moving
                    ? 'Pause page motion'
                    : 'Play page motion'
              }
              title={
                motion.reduced
                  ? 'Device prefers reduced motion'
                  : motion.moving
                    ? 'Pause page motion'
                    : 'Play page motion'
              }
            >
              {motion.moving ? <Pause size={15} /> : <Play size={15} />}
            </button>
          </div>
        </div>
        <div className="chapter-line">
          <div className="chapter-inner workbench-width">
            <span className="path-name">DC motor path</span>
            <div className="chapter-scroll" ref={strip}>
              <div
                className="chapter-tabs"
                style={
                  {
                    '--active-tab': Math.max(0, index),
                    '--tab-count': route.length,
                    '--tab-ink': index >= 0 ? modules[route[index]].color : 'transparent',
                  } as CSSProperties
                }
              >
                {route.map((id, i) => {
                  const step = modules[id],
                    Icon = step.icon
                  return (
                    <a
                      key={id}
                      href={`#${id}`}
                      aria-current={id === page ? 'page' : undefined}
                      style={{ '--tab-color': step.color } as CSSProperties}
                    >
                      <Icon size={17} />
                      <span>{step.name}</span>
                      {progress?.completed[id] ? (
                        <Check className="tab-check" size={13} aria-label="Completed" />
                      ) : (
                        <small>{String(i + 1).padStart(2, '0')}</small>
                      )}
                    </a>
                  )
                })}
              </div>
            </div>
            <span className="chapter-progress">
              {progress ? `${completed} / ${route.length} complete` : 'Loading record…'}
            </span>
          </div>
        </div>
      </nav>
    </header>
  )
}
