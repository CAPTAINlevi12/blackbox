import { useLayoutEffect, useState } from 'react'
import App from './App'
import AuthScreen from './AuthScreen'
import { accountRoute, authHref, isAccountChange } from './accountRoutes'

export default function Entry() {
  const [route, setRoute] = useState(accountRoute)
  useLayoutEffect(() => {
    function visit() {
      setRoute(accountRoute())
    }
    function changed(e: StorageEvent) {
      if (isAccountChange(e)) window.location.reload()
    }
    function restored(e: PageTransitionEvent) {
      if (e.persisted) window.location.reload()
    }
    window.addEventListener('hashchange', visit)
    window.addEventListener('storage', changed)
    window.addEventListener('pageshow', restored)
    return () => {
      window.removeEventListener('hashchange', visit)
      window.removeEventListener('storage', changed)
      window.removeEventListener('pageshow', restored)
    }
  }, [])
  useLayoutEffect(() => {
    // Keep the email secret in this form's memory, not in the address bar or history.
    if (route?.token) window.history.replaceState(null, '', authHref(route.page, route.next))
  }, [route])
  return route ? (
    <AuthScreen key={`${route.page}:${route.next}:${route.token ?? ''}`} route={route} />
  ) : (
    <App />
  )
}
