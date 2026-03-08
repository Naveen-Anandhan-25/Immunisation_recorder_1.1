import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { logoutParent, logoutAdmin } from '../services/api'
import { useToast } from './Toast'
import { useLang, LANGUAGES } from '../i18n/LangContext'

export default function Navbar() {
  const { auth, setAuth } = useAuth()
  const { addToast } = useToast()
  const { lang, switchLang, t } = useLang()
  const navigate = useNavigate()
  const [showLangMenu, setShowLangMenu] = useState(false)

  const handleLogout = async () => {
    try {
      if (auth.role === 'admin') await logoutAdmin()
      else await logoutParent()
      setAuth({ role: null, loading: false })
      addToast('Logged out successfully', 'info')
      navigate('/')
    } catch {
      addToast('Logout failed', 'error')
    }
  }

  const currentLang = LANGUAGES.find(l => l.code === lang)

  return (
    <nav className="bg-white border-b border-teal-100 shadow-sm sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">

        {/* Logo */}
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center text-white text-sm font-bold">💉</div>
          <span className="font-display font-bold text-teal-800 text-lg">{t('nav_brand')}</span>
        </Link>

        <div className="flex items-center gap-3">

          {/* Language Switcher */}
          <div className="relative">
            <button
              onClick={() => setShowLangMenu(p => !p)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-teal-300 bg-white text-sm font-medium text-slate-600 transition-all">
              <span>{currentLang?.flag}</span>
              <span className="hidden sm:inline">{currentLang?.label}</span>
              <span className="text-xs text-slate-400">▾</span>
            </button>

            {showLangMenu && (
              <div className="absolute right-0 top-10 bg-white border border-slate-200 rounded-xl shadow-lg py-1 min-w-32 z-50">
                {LANGUAGES.map(l => (
                  <button
                    key={l.code}
                    onClick={() => { switchLang(l.code); setShowLangMenu(false) }}
                    className={`w-full text-left px-4 py-2 text-sm flex items-center gap-2 hover:bg-teal-50 transition-colors
                      ${lang === l.code ? 'text-teal-600 font-semibold bg-teal-50' : 'text-slate-600'}`}>
                    <span>{l.flag}</span>
                    <span>{l.label}</span>
                    {lang === l.code && <span className="ml-auto text-teal-500">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Click outside to close lang menu */}
          {showLangMenu && (
            <div className="fixed inset-0 z-40" onClick={() => setShowLangMenu(false)} />
          )}

          {/* Nav Links */}
          {!auth.loading && auth.role === null && (
            <>
              <Link to="/login" className="text-sm font-medium text-slate-600 hover:text-teal-600 transition-colors">
                {t('nav_login')}
              </Link>
              <Link to="/register" className="btn-primary text-sm py-2 px-4">
                {t('nav_register')}
              </Link>
              <Link to="/admin/login" className="text-sm text-slate-400 hover:text-slate-600 transition-colors">
                {t('nav_admin')}
              </Link>
            </>
          )}

          {!auth.loading && auth.role === 'parent' && (
            <>
              <Link to="/dashboard" className="text-sm font-medium text-slate-600 hover:text-teal-600 transition-colors">
                {t('nav_dashboard')}
              </Link>
              <span className="text-sm text-slate-400">{t('nav_hi')}, {auth.name}</span>
              <button onClick={handleLogout} className="btn-secondary text-sm py-2 px-4">
                {t('nav_logout')}
              </button>
            </>
          )}

          {!auth.loading && auth.role === 'admin' && (
            <>
              <Link to="/admin/dashboard" className="text-sm font-medium text-slate-600 hover:text-teal-600 transition-colors">
                {t('nav_admin_panel')}
              </Link>
              <span className="text-sm text-slate-400">Admin: {auth.username}</span>
              <button onClick={handleLogout} className="btn-secondary text-sm py-2 px-4">
                {t('nav_logout')}
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
