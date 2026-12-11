import { isModel, route, type Module } from './lesson'

const pages = ['sign-in', 'sign-up', 'forgot', 'verify', 'reset', 'account'] as const
export type AuthPage = (typeof pages)[number]
export type AccountRoute = { page: AuthPage; next: string; token: string | null }
const eventKey = 'blackbox-account-change'

function safeNext(value: string | null) {
  return value &&
    (value === 'notebook' || value === 'overview' || isModel(value) || route.includes(value as Module))
    ? value
    : 'overview'
}
export function authHref(page: AuthPage, next: string = 'overview') {
  return `#${page}${next === 'overview' ? '' : `?next=${encodeURIComponent(safeNext(next))}`}`
}
export function accountRoute(): AccountRoute | null {
  const [name, raw = ''] = window.location.hash.slice(1).split('?', 2)
  if (!pages.includes(name as AuthPage)) return null
  const params = new URLSearchParams(raw)
  return { page: name as AuthPage, next: safeNext(params.get('next')), token: params.get('token') }
}
export function notifyAccountChange() {
  try {
    localStorage.setItem(eventKey, crypto.randomUUID())
  } catch {
    /* The active tab still refreshes. */
  }
}
export function finishAccountChange(next: string) {
  notifyAccountChange()
  window.history.replaceState(null, '', `#${safeNext(next)}`)
  window.location.reload()
}
export function isAccountChange(event: StorageEvent) {
  return event.key === eventKey
}
