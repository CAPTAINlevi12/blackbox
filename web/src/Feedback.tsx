import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  Angry,
  Bug,
  Check,
  Frown,
  Laugh,
  Lightbulb,
  MapPin,
  Meh,
  MessageSquare,
  Send,
  Smile,
  Star,
  X,
} from 'lucide-react'
import { message, pageName, post, type Page } from './lesson'
import './feedback.css'

const categories = {
  experience: {
    label: 'Rate experience',
    icon: Star,
    prompt: 'What stood out?',
    placeholder: 'What helped you learn, or what could be clearer?',
  },
  idea: {
    label: 'Suggest an idea',
    icon: Lightbulb,
    prompt: 'What would you change or add?',
    placeholder: 'Tell us what would make this activity better and why.',
  },
  issue: {
    label: 'Report a problem',
    icon: Bug,
    prompt: 'What happened?',
    placeholder: 'Tell us what you tried and what you expected to happen.',
  },
}
type Category = keyof typeof categories
const categoryOrder = Object.keys(categories) as Category[]
const ratings = [
  { score: 1, label: 'Very frustrating', icon: Angry },
  { score: 2, label: 'Frustrating', icon: Frown },
  { score: 3, label: 'Okay', icon: Meh },
  { score: 4, label: 'Good', icon: Smile },
  { score: 5, label: 'Excellent', icon: Laugh },
]
const maxCommentLength = 1200

type Draft = { page: Page; category: Category; rating: number | null; comment: string }

function newDraft(page: Page): Draft {
  return { page, category: 'experience', rating: null, comment: '' }
}

export default function Feedback({ page, triggerHost }: { page: Page; triggerHost: HTMLElement | null }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const sending = useRef(false)
  const retry = useRef<{ payload: string; id: string } | null>(null)
  const [draft, setDraft] = useState(() => newDraft(page))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<string | null>(null)
  const category = categories[draft.category]
  const experience = draft.category === 'experience'
  const context = pageName(draft.page)
  const selectedRating = ratings.find(({ score }) => score === draft.rating)

  useEffect(() => {
    if (receipt && dialog.current?.open) heading.current?.focus()
  }, [receipt])

  function update(changes: Partial<Omit<Draft, 'page'>>) {
    setDraft((current) => ({ ...current, ...changes }))
    setError('')
  }

  function open() {
    const untouched = draft.category === 'experience' && draft.rating === null && !draft.comment
    if (!busy && !receipt && untouched) {
      setDraft(newDraft(page))
      setError('')
    }
    dialog.current?.showModal()
    heading.current?.focus()
  }

  function close() {
    dialog.current?.close()
  }

  function dismissReceipt() {
    if (!receipt) return
    setReceipt(null)
    setDraft(newDraft(page))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current) return
    const details = {
      ...draft,
      rating: experience ? draft.rating : null,
      comment: draft.comment.trim(),
    }
    if (!experience && !details.comment) {
      setError('Add a short description before sending.')
      event.currentTarget.querySelector('textarea')?.focus()
      return
    }
    sending.current = true
    setBusy(true)
    setError('')
    try {
      const payload = JSON.stringify(details)
      const id = retry.current?.payload === payload ? retry.current.id : crypto.randomUUID()
      retry.current = { payload, id }
      const result = await post<{ id: string }>(
        'feedback',
        { ...details, request_id: id },
        AbortSignal.timeout?.(15_000),
      )
      retry.current = null
      setReceipt(result.id)
    } catch (error) {
      setError(`Couldn’t send your feedback. Your draft is still here. ${message(error)}`)
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  return (
    <>
      {triggerHost && createPortal(
        <button className="secondary feedback-trigger" type="button" onClick={open} aria-haspopup="dialog">
          <MessageSquare size={16} aria-hidden="true" /> Feedback
        </button>,
        triggerHost,
      )}
      <dialog
        className="feedback-dialog"
        ref={dialog}
        onClose={dismissReceipt}
        aria-labelledby="feedback-title"
      >
        <header className="feedback-header">
          <span className="feedback-mark" aria-hidden="true">
            {receipt ? <Check size={23} /> : <MessageSquare size={23} />}
          </span>
          <div>
            <p className="eyebrow">BLACKBOX / Feedback</p>
            <h2 id="feedback-title" ref={heading} tabIndex={-1}>
              {receipt ? 'Feedback received' : 'Help improve the workbench'}
            </h2>
          </div>
          <button
            type="button"
            className="feedback-close"
            onClick={close}
            aria-label="Close feedback"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <div className="feedback-body">
          <span className="tag feedback-context">
            <MapPin size={13} aria-hidden="true" /> About: {context}
          </span>
          {receipt ? (
            <div className="feedback-receipt">
              <p>Thanks for taking the time to tell us about your experience.</p>
              <div className="feedback-reference">
                <small>Receipt ID</small>
                <code>{receipt}</code>
              </div>
              <button type="button" className="primary" onClick={close}>
                Back to workbench
              </button>
            </div>
          ) : (
            <form className="feedback-form" onSubmit={submit}>
              <fieldset className="feedback-fields" disabled={busy}>
                <fieldset>
                  <legend>What would you like to share?</legend>
                  <div className="feedback-options">
                    {categoryOrder.map((key) => {
                      const { icon: Icon, label } = categories[key]
                      return (
                        <label key={key}>
                          <input
                            className="sr-only"
                            type="radio"
                            name="feedback-category"
                            checked={draft.category === key}
                            onChange={() => update({ category: key })}
                          />
                          <span className="feedback-option">
                            <Icon size={19} aria-hidden="true" /> {label}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
                {experience && (
                  <fieldset>
                    <legend>How was your experience?</legend>
                    <div className="feedback-options feedback-ratings">
                      {ratings.map(({ score, label, icon: Icon }) => (
                        <label key={score}>
                          <input
                            className="sr-only"
                            type="radio"
                            name="feedback-rating"
                            required
                            checked={draft.rating === score}
                            onChange={() => update({ rating: score })}
                          />
                          <span className="feedback-option" aria-hidden="true">
                            <Icon size={22} /> {score}
                          </span>
                          <span className="sr-only">{score} out of 5: {label}</span>
                        </label>
                      ))}
                    </div>
                    <div className="feedback-scale" aria-hidden="true">
                      <small>Frustrating</small>
                      <strong>{selectedRating?.label}</strong>
                      <small>Excellent</small>
                    </div>
                  </fieldset>
                )}
                <label className="feedback-comment" htmlFor="feedback-comment">
                  {category.prompt} {experience && <small>(optional)</small>}
                </label>
                <textarea
                  id="feedback-comment"
                  placeholder={category.placeholder}
                  value={draft.comment}
                  onChange={(event) => update({ comment: event.target.value })}
                  maxLength={maxCommentLength}
                  required={!experience}
                  aria-describedby="feedback-count"
                  rows={3}
                />
                <small id="feedback-count" className="feedback-count">
                  {draft.comment.length.toLocaleString()} / {maxCommentLength.toLocaleString()} characters
                </small>
              </fieldset>
              {error && <p className="error feedback-error" role="alert">{error}</p>}
              <div className="feedback-actions">
                <small>No name or email needed. Notebook trials aren’t included.</small>
                <button type="submit" className="primary" disabled={busy}>
                  <Send size={16} aria-hidden="true" /> {busy ? 'Sending…' : 'Send feedback'}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  )
}
