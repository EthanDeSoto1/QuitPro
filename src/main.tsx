import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './app/App'
import { ErrorScreen } from './app/ErrorScreen'
import './ui/theme.css'

const root = document.getElementById('root')
if (!root) throw new Error('The page is missing its root element')

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorScreen>
        <App />
      </ErrorScreen>
    </BrowserRouter>
  </StrictMode>,
)
