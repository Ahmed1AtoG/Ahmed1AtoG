import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { startUpdates } from './lib/pwa'
import { enableRefractionIfSupported } from './lib/theme'
import './styles/index.css'

enableRefractionIfSupported()
startUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
