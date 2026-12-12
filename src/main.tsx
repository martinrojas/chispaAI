import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <h1 className="p-4 font-display text-4xl font-bold">ChispaAI</h1>
  </StrictMode>,
)
