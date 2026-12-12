import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Gallery } from './app/Gallery'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {window.location.pathname === '/gallery' ? <Gallery /> : <App />}
  </StrictMode>,
)
