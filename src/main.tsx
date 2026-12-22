import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from './components/ThemeProvider'
import { getAllBookMetadata, migrateLegacyLocalStorage, requestPersistentStorage } from './lib/storage'
import { initInstallPrompt } from './lib/install'

initInstallPrompt()

async function prepareStorage() {
  try {
    // Must finish before the reader mounts, or it would read empty highlights.
    await migrateLegacyLocalStorage();
    if ((await getAllBookMetadata()).length > 0) {
      void requestPersistentStorage();
    }
  } catch (err) {
    console.error('Storage preparation failed:', err);
  }
}

prepareStorage().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>
    </StrictMode>,
  )
})
