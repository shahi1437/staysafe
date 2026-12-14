import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ui/ErrorBoundary'

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

// Both stay off until their address is set in the Vercel environment settings.
const sentryDsn = import.meta.env.VITE_SENTRY_DSN
if (sentryDsn) {
  void import('@sentry/react').then((Sentry) => Sentry.init({
      dsn: sentryDsn,
      // Errors only: nothing that could identify a person is sent.
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    }))
}

const analyticsToken = import.meta.env.VITE_CLOUDFLARE_ANALYTICS_TOKEN
if (analyticsToken) {
  const script = document.createElement('script')
  script.defer = true
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js'
  script.dataset.cfBeacon = JSON.stringify({ token: analyticsToken })
  document.head.appendChild(script)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
