import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CircleDot,
  Compass,
  Layers3,
  Pause,
  Play,
  Search,
  Waves,
  X,
  Zap,
} from 'lucide-react'
import ExperimentArt, { type ExperimentId } from './ExperimentArt'
import { modelBenches, modules, type Progress } from './lesson'
import GuidedLesson from './GuidedLesson'
import './learning-home.css'

const topics = {
  all: { name: 'All topics', icon: Layers3 },
  motion: { name: 'Motion & machines', icon: CircleDot },
  energy: { name: 'Electricity & energy', icon: Zap },
  fluid: { name: 'Fluid pressure', icon: Waves },
} as const
type Topic = keyof typeof topics
type Exhibit = {
  id: ExperimentId
  topic: Exclude<Topic, 'all'>
  question: string
  invitation: string
  ink: string
  tint: string
  fill: string
  keywords: string
}
const exhibits: Exhibit[] = [
  {
    id: 'pendulum',
    topic: 'motion',
    question: 'Does a heavier bob swing faster?',
    invitation: 'Pull it back and let go. Try the same swing on the Moon.',
    ink: '#694119',
    tint: '#fff0d7',
    fill: '#e7ac58',
    keywords: 'gravity mass oscillation string time period Earth Moon Mars',
  },
  {
    id: 'motor',
    topic: 'energy',
    question: 'What makes a motor turn?',
    invitation: 'Change the voltage, load the shaft, and watch it spin down.',
    ink: '#155e65',
    tint: '#e0f4ef',
    fill: '#dd9462',
    keywords: 'DC magnet coil electromagnetism voltage electricity load shaft speed circuit',
  },
  {
    id: 'solar',
    topic: 'energy',
    question: 'Where should a solar panel point?',
    invitation: 'Tilt the cells toward the beam, then put a filter in its path.',
    ink: '#23516f',
    tint: '#e5f1fb',
    fill: '#edb84c',
    keywords: 'photovoltaic sun light power tilt shade temperature panel energy',
  },
  {
    id: 'gears',
    topic: 'motion',
    question: 'Can a third gear change direction?',
    invitation: 'Fit an idler and follow a marked tooth through the train.',
    ink: '#554679',
    tint: '#eeeafa',
    fill: '#b798dc',
    keywords: 'transmission gears motion machines torque ratio teeth idler rotation',
  },
  {
    id: 'bulb',
    topic: 'energy',
    question: 'Why does a cold bulb draw more current?',
    invitation: 'Follow a tungsten filament through its first five seconds.',
    ink: '#8a4324',
    tint: '#fcebe0',
    fill: '#eca257',
    keywords: 'electric light heat current tungsten filament resistance temperature power',
  },
  {
    id: 'hydraulics',
    topic: 'fluid',
    question: 'How can a small piston lift a heavy load?',
    invitation: 'Push the pump. Compare the distance each piston travels.',
    ink: '#315e77',
    tint: '#e5f2f5',
    fill: '#d29b70',
    keywords: 'hydraulic fluids pressure force lift pump pistons Pascal work',
  },
]
function nameOf(id: ExperimentId) {
  return id === 'motor' ? 'DC motor' : modelBenches[id].name
}
function benchLink(id: ExperimentId) {
  return `#${id === 'motor' ? 'what-if' : id}`
}
function artStyle(exhibit: Exhibit): CSSProperties {
  return {
    '--plate-ink': exhibit.ink,
    '--plate-tint': exhibit.tint,
    '--plate-fill': exhibit.fill,
  } as CSSProperties
}

function useMotionPreference() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [paused, setPaused] = useState(() => {
    try {
      return localStorage.getItem('blackbox-home-motion') === 'paused'
    } catch {
      return false
    }
  })
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  function toggle() {
    const value = !paused
    setPaused(value)
    try {
      localStorage.setItem('blackbox-home-motion', value ? 'paused' : 'playing')
    } catch {
      /* The in-memory preference still applies. */
    }
  }
  return { moving: !reduced && !paused, reduced, toggle }
}

function goToSection(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'start' })
}

function Spotlight({
  exhibit,
  number,
  count,
  onStep,
  motion,
}: {
  exhibit: Exhibit
  number: number
  count: number
  onStep: (step: number) => void
  motion: ReturnType<typeof useMotionPreference>
}) {
  return (
    <section
      className="spotlight"
      aria-label="Experiment preview"
      style={artStyle(exhibit)}
      data-reveal=""
    >
      <div className="spotlight-story">
        <div className="spotlight-label">
          Experiment preview <span>/</span> {nameOf(exhibit.id)}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <h2>{exhibit.question}</h2>
          <p>{exhibit.invitation}</p>
        </div>
        <a
          className="spotlight-link"
          href={benchLink(exhibit.id)}
          aria-label={`Open ${nameOf(exhibit.id)} bench`}
        >
          Open the workbench <ArrowUpRight size={19} />
        </a>
        <div className="spotlight-controls">
          <button
            type="button"
            disabled={count < 2}
            onClick={() => onStep(-1)}
            aria-label="Previous preview"
          >
            <ArrowLeft size={17} />
          </button>
          <span>
            {String(number).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </span>
          <button type="button" disabled={count < 2} onClick={() => onStep(1)} aria-label="Next preview">
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
      <div className="spotlight-plate">
        <span className="plate-caption">
          FIG. {String(exhibits.indexOf(exhibit) + 1).padStart(2, '0')}
        </span>
        <ExperimentArt key={exhibit.id} id={exhibit.id} />
        <button
          type="button"
          className="motion-key"
          disabled={motion.reduced}
          onClick={motion.toggle}
          aria-label={
            motion.reduced
              ? 'Motion off: reduced motion preference'
              : motion.moving
                ? 'Pause animations'
                : 'Play animations'
          }
          title={
            motion.reduced
              ? 'Device prefers reduced motion'
              : motion.moving
                ? 'Pause illustrations'
                : 'Play illustrations'
          }
        >
          {motion.moving ? <Pause size={15} /> : <Play size={15} />}
        </button>
      </div>
    </section>
  )
}

export default function LearningHome({
  progress,
  notebook,
  feedback,
  account,
}: {
  progress?: Progress
  notebook: ReactNode
  feedback: ReactNode
  account: ReactNode
}) {
  const [topic, setTopic] = useState<Topic>('all')
  const [query, setQuery] = useState('')
  const [previewIndex, setPreviewIndex] = useState(0)
  const search = useRef<HTMLInputElement>(null)
  const home = useRef<HTMLDivElement>(null)
  const motion = useMotionPreference()
  const collection = exhibits.filter((e) => topic === 'all' || e.topic === topic)
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = collection.filter((e) => {
    const content =
      `${nameOf(e.id)} ${topics[e.topic].name} ${e.question} ${e.invitation} ${e.keywords}`.toLowerCase()
    return words.every((word) => content.includes(word))
  })
  const featured = collection[previewIndex % collection.length]
  const lastId = progress?.history[0]?.inputs.module
  const lastName = lastId && { ...modules, ...modelBenches }[lastId].name
  useEffect(() => {
    if (!motion.moving || !home.current || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.setAttribute('data-reveal', 'seen')
          observer.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -12px 0px' },
    )
    home.current.querySelectorAll('[data-reveal=""]').forEach((el) => {
      // What is already on screen stays readable immediately. Animate only subsequent arrivals.
      if (el.getBoundingClientRect().top < window.innerHeight - 12)
        el.setAttribute('data-reveal', 'ready')
      else observer.observe(el)
    })
    return () => observer.disconnect()
  }, [motion.moving, topic, query])
  useEffect(() => {
    const openNotebook = () => {
      if (window.location.hash === '#notebook') goToSection('home-notebook')
    }
    openNotebook()
    window.addEventListener('hashchange', openNotebook)
    return () => window.removeEventListener('hashchange', openNotebook)
  }, [])
  function selectTopic(value: Topic) {
    setTopic(value)
    setPreviewIndex(0)
  }
  function clearFilters() {
    selectTopic('all')
    setQuery('')
    search.current?.focus()
  }

  return (
    <div ref={home} className="learning-home" data-motion={motion.moving ? 'on' : 'off'}>
      <a
        href="#home-main"
        className="skip"
        onClick={(e) => {
          e.preventDefault()
          goToSection('home-main')
        }}
      >
        Skip to learning choices
      </a>
      <header className="discovery-header">
        <div className="home-width discovery-header-inner">
          <a
            className="brand discovery-brand"
            href="#overview"
            aria-label="BLACKBOX home"
            onClick={() => window.scrollTo(0, 0)}
          >
            <img src="/cube.svg" alt="" />
            BLACKBOX
          </a>
          <span className="studio-word">Learning studio</span>
          <nav aria-label="Home navigation">
            <button type="button" onClick={() => goToSection('home-catalog')}>
              <Compass size={16} />
              Experiments
            </button>
            <button type="button" onClick={() => goToSection('home-notebook')}>
              <BookOpen size={16} />
              Notebook{progress && progress.total > 0 && <b>{progress.total}</b>}
            </button>
            {feedback}
            {account}
          </nav>
        </div>
      </header>
      <main id="home-main" tabIndex={-1} className="home-width discovery-main">
        <section className="discovery-hero" aria-labelledby="welcome-title">
          <div className="welcome-copy">
            <h1 id="welcome-title">
              What do you want to <em>learn today?</em>
            </h1>
            <div className="welcome-intro">
              <p>
                Choose a topic. Then take something apart, change a setting, or measure it for yourself.
              </p>
              <div className="welcome-actions">
                <button
                  type="button"
                  className="browse-link"
                  onClick={() => goToSection('home-catalog')}
                >
                  Browse experiments <ArrowDown size={16} />
                </button>
                {lastId && lastName && (
                  <a className="home-resume" href={`#${lastId}`}>
                    Resume {lastName}
                    <ArrowRight size={14} />
                  </a>
                )}
              </div>
            </div>
            <div className="topic-label" id="topic-label">
              Choose a topic
            </div>
            <div className="topic-choices" role="group" aria-labelledby="topic-label">
              {(Object.keys(topics) as Topic[]).map((id) => {
                const t = topics[id],
                  Icon = t.icon
                return (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={topic === id}
                    onClick={() => selectTopic(id)}
                  >
                    <Icon size={15} />
                    {t.name}
                  </button>
                )
              })}
            </div>
          </div>
          <Spotlight
            exhibit={featured}
            number={(previewIndex % collection.length) + 1}
            count={collection.length}
            motion={motion}
            onStep={(step) => setPreviewIndex((i) => (i + step + collection.length) % collection.length)}
          />
        </section>

        <section
          className="discovery-library"
          aria-label="Model library"
          id="home-catalog"
          tabIndex={-1}
        >
          <div className="catalog-heading" data-reveal="">
            <h2>Choose an experiment</h2>
            <div className="home-search">
              <Search size={17} />
              <input
                ref={search}
                type="search"
                aria-label="Search experiments"
                placeholder="Search experiments"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery('')
                    search.current?.focus()
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>
          <div className="catalog-meta">
            <span role="status">
              {matches.length} {matches.length === 1 ? 'experiment' : 'experiments'}
              {topic !== 'all' ? ` · ${topics[topic].name}` : ''}
            </span>
          </div>
          <div className="library-models discovery-cards">
            {matches.map((e) => (
              <div key={e.id} className="catalog-entry" data-reveal="" style={artStyle(e)}>
                <a href={benchLink(e.id)} className="experiment-card">
                  <div className="card-plate">
                    <ExperimentArt id={e.id} />
                  </div>
                  <div className="card-body">
                    <small>{topics[e.topic].name}</small>
                    <div className="card-name">
                      <h3>{nameOf(e.id)}</h3>
                      <ArrowUpRight size={19} />
                    </div>
                    <p>{e.question}</p>
                  </div>
                </a>
              </div>
            ))}
          </div>
          {matches.length === 0 && (
            <div className="catalog-empty">
              <Search size={23} />
              <h3>No matching experiments</h3>
              <p>Try a model name like “solar” or a concept like “gravity”.</p>
              <button type="button" className="home-button quiet" onClick={clearFilters}>
                Show all experiments
              </button>
            </div>
          )}
        </section>
        <GuidedLesson progress={progress} motion={motion.moving} />
        <div id="home-notebook" tabIndex={-1} className="home-notebook" data-reveal="">
          {notebook}
        </div>
        <footer>
          <strong>BLACKBOX</strong>
          <span>Don’t just learn it. Experience it.</span>
        </footer>
      </main>
    </div>
  )
}
