import { useEffect, useState, type RefObject } from 'react'

export function useMotionPreference() {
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
      /* Storage is optional. */
    }
  }
  return { moving: !reduced && !paused, reduced, toggle }
}

export type MotionPreference = ReturnType<typeof useMotionPreference>

export function useSectionReveals(
  root: RefObject<HTMLElement | null>,
  enabled: boolean,
  contentKey: string,
  selector = '[data-reveal=""]',
) {
  useEffect(() => {
    if (!enabled || !root.current || !('IntersectionObserver' in window)) return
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
    root.current.querySelectorAll(selector).forEach((el) => {
      if (el.getAttribute('data-reveal')) return
      if (el.getBoundingClientRect().top < window.innerHeight - 12)
        el.setAttribute('data-reveal', 'ready')
      else observer.observe(el)
    })
    return () => observer.disconnect()
  }, [root, enabled, contentKey, selector])
}
