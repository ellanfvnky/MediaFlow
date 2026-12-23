import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { TRANSLATIONS } from './translations'

const I18nContext = createContext({
  lang: 'en',
  setLang: () => {},
  t: (key) => TRANSLATIONS.en[key] || key,
})

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = window.localStorage.getItem('mf_lang')
    return saved && TRANSLATIONS[saved] ? saved : 'en'
  })

  // Sync initial language from saved Electron settings.json
  useEffect(() => {
    window.api?.getSettings?.().then((s) => {
      if (s?.language && TRANSLATIONS[s.language]) {
        setLangState(s.language)
        window.localStorage.setItem('mf_lang', s.language)
      }
    }).catch(() => {})
  }, [])

  const setLang = useCallback((nextLang) => {
    if (!TRANSLATIONS[nextLang]) return
    setLangState(nextLang)
    window.localStorage.setItem('mf_lang', nextLang)
  }, [])

  const t = useCallback((key) => {
    return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key
  }, [lang])

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  return useContext(I18nContext)
}
