import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { DloIntroHost } from './components/DloIntro'
import { installFeedback } from './lib/feedback'

installFeedback()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
    {/* Beside the app, not inside it — see DloIntro.tsx. */}
    <DloIntroHost />
  </StrictMode>,
)
