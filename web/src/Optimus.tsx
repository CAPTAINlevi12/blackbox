import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bot, Send, X } from 'lucide-react'
import type { Page } from './lesson'
import { answerQuestion, pageName, type Reply } from './optimusGuide'
import './optimus.css'

type Turn = { question: string; reply: Reply }
const suggestions = ['Where is Explore?', 'What can I do here?', 'How does a DC motor turn?']

export default function Optimus({ page }: { page: Page }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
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
    input.current?.focus({ preventScroll: true })
  }

  function close() {
    setOpen(false)
    launcher.current?.focus({ preventScroll: true })
  }

  return (
    <div
      className="optimus"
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
            <Bot size={26} aria-hidden="true" />
            <div>
              <div className="eyebrow">Workbench guide</div>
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
              Looking for a section? Tell me what you’d like to try, or ask me about the DC motor lesson.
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
                            setOpen(false)
                            document.getElementById('main')?.focus({ preventScroll: true })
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
            <button type="submit" className="primary" disabled={!draft.trim()} aria-label="Send question">
              <Send size={17} aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
      <button
        type="button"
        className="primary optimus-launcher"
        ref={launcher}
        aria-label={open ? 'Minimize Optimus' : 'Open Optimus'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? 'optimus-panel' : undefined}
        onClick={() => open ? close() : setOpen(true)}
      >
        <Bot size={21} aria-hidden="true" /> Optimus
      </button>
    </div>
  )
}
