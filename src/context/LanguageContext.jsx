import { createContext, useContext, useState, useCallback } from 'react'
import translations from '../i18n/translations.js'

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('lang') || 'en')

  const toggleLang = useCallback(() => {
    setLang(prev => {
      const next = prev === 'en' ? 'ru' : 'en'
      localStorage.setItem('lang', next)
      return next
    })
  }, [])

  // t('section.key', { var: value }) — replaces {var} in the string
  const t = useCallback((keyPath, vars) => {
    const keys = keyPath.split('.')
    let str = translations[lang]
    for (const k of keys) {
      str = str?.[k]
      if (str === undefined) return keyPath
    }
    if (!vars) return str
    return String(str).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')
  }, [lang])

  return (
    <LanguageContext.Provider value={{ lang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  return useContext(LanguageContext)
}
