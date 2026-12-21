import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applyTheme, readSavedTheme } from './hooks/useTheme'
import { captureIncomingShare } from './utils/shareTarget'
import './index.css'


// Áp giao diện sáng/tối trước khi vẽ để không bị nháy màu
applyTheme(readSavedTheme())

// Mở từ bảng Chia sẻ của app khác → giữ lại nội dung (kể cả khi phải đăng nhập trước)
captureIncomingShare()


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
