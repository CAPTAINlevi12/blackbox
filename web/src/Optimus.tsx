import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, ChevronDown, Send, X } from 'lucide-react'
import { pageName, type Page } from './lesson'
import { answerQuestion, type Reply } from './optimusGuide'
import PrimeAvatar, { type Gesture } from './PrimeAvatar'
import './optimus.css'

type Turn = { question: string; reply: Reply }
const suggestions = ['Where is Explore?', 'What can I do here?', 'How does a DC motor turn?']

function lookAtPointer(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType === 'touch') return
  const widget = event.currentTarget
  const bounds = widget.getBoundingClientRect()
  const yaw = ((event.clientX - bounds.left) / bounds.width - 0.5) * 36
  const pitch = (0.5 - (event.clientY - bounds.top) / bounds.height) * 20
  widget.style.setProperty('--prime-yaw', `${yaw.toFixed(1)}deg`)
  widget.style.setProperty('--prime-pitch', `${pitch.toFixed(1)}deg`)
}

export default function Optimus({ page }: { page: Page }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [gesture, setGesture] = useState<Gesture>()
  const listening = Boolean(draft.trim())
  const status = gesture === 'nod' ? 'Answer ready' : 'Workbench guide'
  const launcher = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true })
  }, [open])
  useEffect(() => {
    if (open && log.current && turns.length) log.current.scrollTop = log.current.scrollHeight
  }, [open, turns])

  function ask(value: string) {
    const question = value.trim()
    if (!question) return
    setTurns((history) => [
      ...history,
      { question, reply: answerQuestion(question, page, history.at(-1)?.reply) },
    ])
    setDraft('')
    setGesture('nod')
    input.current?.focus({ preventScroll: true })
  }

  function greet() {
    setGesture('wave')
    setOpen(true)
  }

  function close() {
    setGesture(undefined)
    setOpen(false)
    launcher.current?.focus({ preventScroll: true })
  }

  return (
    <div
      className="optimus"
      onPointerMove={lookAtPointer}
      onPointerLeave={({ currentTarget }) => {
        currentTarget.style.removeProperty('--prime-yaw')
        currentTarget.style.removeProperty('--prime-pitch')
      }}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.preventDefault()
          close()
        }
      }}
    >
      {open && (
        <section
          id="optimus-panel"
          className="optimus-panel"
          role="dialog"
          aria-labelledby="optimus-title"
        >
          <header className="optimus-header">
            <PrimeAvatar key={turns.length} gesture={gesture} listening={listening} />
            <div>
              <div className="eyebrow">{listening ? 'Reading along' : status}</div>
              <h2 id="optimus-title">Optimus</h2>
            </div>
            <button type="button" className="optimus-close" aria-label="Close Optimus" onClick={close}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          <div
            className="optimus-log"
            ref={log}
            role="log"
            aria-label="Conversation with Optimus"
            tabIndex={0}
          >
            <p>
              Looking for a section? Tell me which experiment you’d like to try, or ask me about the DC motor lesson.
            </p>
            {turns.length === 0 && (
              <div className="optimus-options" role="group" aria-label="Suggested questions">
                {suggestions.map((question) => (
                  <button key={question} type="button" onClick={() => ask(question)}>
                    {question}
                  </button>
                ))}
              </div>
            )}
            {turns.map(({ question, reply }, index) => (
              <div className="optimus-turn" key={index}>
                <p className="optimus-question">
                  <span className="sr-only">You: </span>{question}
                </p>
                <div className="optimus-reply">
                  <small>Optimus</small>
                  <p>{reply.text}</p>
                  {reply.links && (
                    <div className="optimus-options">
                      {reply.links.map((to) => (
                        <a
                          key={to}
                          href={`#${to}`}
                          onClick={(event) => {
                            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
                            setGesture('point')
                            setOpen(false)
                            requestAnimationFrame(() => document.querySelector('main')?.focus({ preventScroll: true }))
                            if (to === page) window.scrollTo(0, 0)
                          }}
                        >
                          Open {pageName(to)} <ArrowRight size={14} aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            className="optimus-form"
            onSubmit={(event) => {
              event.preventDefault()
              ask(draft)
            }}
          >
            <label htmlFor="optimus-question" className="sr-only">Ask Optimus a question</label>
            <input
              id="optimus-question"
              ref={input}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask Optimus…"
              maxLength={500}
              autoComplete="off"
            />
            <button type="submit" className="primary" disabled={!listening} aria-label="Send question">
              <Send size={17} aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
      <button
        type="button"
        className="optimus-launcher"
        ref={launcher}
        aria-label={open ? 'Minimize Optimus' : 'Open Optimus'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? 'optimus-panel' : undefined}
        onClick={open ? close : greet}
        onAnimationEnd={(event) => {
          if (event.animationName === 'prime-point') setGesture(undefined)
        }}
      >
        {open ? <ChevronDown size={18} aria-hidden="true" /> : <PrimeAvatar gesture={gesture} />}
        <span>Optimus{!open && <small>Ask me</small>}</span>
      </button>
    </div>
  )
}
