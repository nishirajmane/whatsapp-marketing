import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './index.css'
import { ConfigErrorScreen } from '@/components/system/ConfigErrorScreen'
import { FullPageLoader } from '@/components/system/FullPageLoader'
import { isConfigValid } from '@/config'
import { ThemeProvider } from '@/providers/ThemeProvider'

const root = createRoot(document.getElementById('root')!)

if (!isConfigValid) {
  // Don't load the app (supabase client would throw without a URL).
  root.render(
    <StrictMode>
      <ThemeProvider>
        <ConfigErrorScreen />
      </ThemeProvider>
    </StrictMode>,
  )
} else {
  root.render(<FullPageLoader />)
  void import('./App').then(({ default: App }) => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
}
