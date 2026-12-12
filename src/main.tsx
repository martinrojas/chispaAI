import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Gallery } from './app/Gallery'
import { AboutPage, VideoPage } from './pages/Pages'
import './index.css'

const routes: Record<string, React.ReactNode> = { '/gallery': <Gallery />, '/about': <AboutPage />, '/video': <VideoPage /> }
// A trailing slash still finds its page.
const path = window.location.pathname.replace(/\/+$/, '')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {routes[path] ?? <App />}
  </StrictMode>,
)
