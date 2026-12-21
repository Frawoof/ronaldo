import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applyTheme, readSavedTheme } from './hooks/useTheme'
import './index.css'


// Áp giao diện sáng/tối trước khi vẽ để không bị nháy màu
applyTheme(readSavedTheme())


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
