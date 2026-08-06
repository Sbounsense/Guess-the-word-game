import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/eq.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { DataProvider } from './context/DataContext.jsx'
import { GamificationProvider } from './context/GamificationContext.jsx'
import { LanguageProvider } from './context/LanguageContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <AuthProvider>
        <DataProvider>
          <GamificationProvider>
            <App />
          </GamificationProvider>
        </DataProvider>
      </AuthProvider>
    </LanguageProvider>
  </StrictMode>
)
