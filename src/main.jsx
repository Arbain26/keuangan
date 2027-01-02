import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { initPwaInstallListener } from './hooks/usePwaInstall'
import './index.css'
import App from './App.jsx'
import { LanguageProvider } from './context/LanguageContext'

initPwaInstallListener()
registerSW({ immediate: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>,
)
