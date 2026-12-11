import { useEffect, useState } from 'react'
import { message, post } from './lesson'

/** A preview never writes a trial. Only the response for the displayed controls may drive the scene. */
export function usePreview<T>(endpoint: string, inputs: object | null) {
  const [last, setLast] = useState<{ inputs: object; data?: T; error?: string } | null>(null)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!inputs) return
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const data = await post<T>(endpoint, inputs, controller.signal)
        if (!controller.signal.aborted) setLast({ inputs, data })
      } catch (e) {
        if (!controller.signal.aborted) setLast({ inputs, error: message(e) })
      }
    }, 110)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [endpoint, inputs, retry])
  return {
    data: last?.inputs === inputs ? last.data : undefined,
    error: last?.inputs === inputs ? last.error : undefined,
    retry: () => setRetry((n) => n + 1),
  }
}
