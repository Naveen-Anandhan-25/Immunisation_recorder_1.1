import { createContext, useContext, useState } from 'react'
import en from './en'
import ta from './ta'
import hi from './hi'

const translations = { en, ta, hi }

export const LANGUAGES = [
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'ta', label: 'தமிழ்',   flag: '🇮🇳' },
  { code: 'hi', label: 'हिंदी',   flag: '🇮🇳' },
]

const LangContext = createContext(null)

export function LangProvider({ children }) {
  const [lang, setLang] = useState(
    () => localStorage.getItem('lang') || 'en'
  )

  const switchLang = (code) => {
    setLang(code)
    localStorage.setItem('lang', code)
  }

  const t = (key) => translations[lang]?.[key] ?? translations['en']?.[key] ?? key

  return (
    <LangContext.Provider value={{ lang, switchLang, t, LANGUAGES }}>
      {children}
    </LangContext.Provider>
  )
}

export const useLang = () => useContext(LangContext)
