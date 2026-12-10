import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { AES } from './config/ae'
import { Landing } from './pages/Landing'
import { Holding } from './pages/Holding'
import './styles/index.css'
import { captureTracking } from './lib/tracking'
import { startAnalytics } from './lib/analytics'

captureTracking() // first load wins, on every route

const Privacy = lazy(() => import('./pages/Privacy').then((m) => ({ default: m.Privacy })))

const path = window.location.pathname.replace(/\/+$/, '').toLowerCase()
const page =
  path === '/brina' ? <Landing ae={AES.brina} /> :
  path === '/zainab' ? <Landing ae={AES.zainab} /> :
  path === '/privacy' ? <Privacy /> :
  <Holding />

if (['/brina', '/zainab', '/privacy'].includes(path)) startAnalytics() // does nothing without consent

createRoot(document.getElementById('root')!).render(
  <StrictMode><Suspense fallback={null}>{page}</Suspense></StrictMode>,
)
