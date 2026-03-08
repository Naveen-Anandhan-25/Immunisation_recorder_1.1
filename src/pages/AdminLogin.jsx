import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loginAdmin } from '../services/api'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/Toast'
import { useLang } from '../i18n/LangContext'

export default function AdminLogin() {
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const { addToast } = useToast()
  const { t } = useLang()
  const [form, setForm]       = useState({ username: '', password: '' })
  const [loading, setLoading] = useState(false)

  const handleChange = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await loginAdmin(form)
      await refresh()
      addToast('Admin login successful', 'success')
      navigate('/admin/dashboard')
    } catch (err) {
      addToast(err.response?.data?.error || 'Login failed', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-slate-800 rounded-2xl flex items-center justify-center text-2xl mx-auto mb-4">🛡️</div>
          <h1 className="text-3xl font-display font-bold text-slate-900">{t('adm_title')}</h1>
          <p className="text-slate-500 mt-2">{t('adm_subtitle')}</p>
          <p className="text-xs text-slate-400 mt-1">{t('adm_default')}</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">{t('adm_username')}</label>
              <input name="username" value={form.username} onChange={handleChange} required
                className="input" placeholder="admin" />
            </div>
            <div>
              <label className="label">{t('adm_password')}</label>
              <input name="password" type="password" value={form.password} onChange={handleChange} required
                className="input" placeholder="Your password" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full bg-slate-800 hover:bg-slate-900 text-white font-semibold py-2.5 px-6 rounded-xl transition-all duration-200 shadow-sm hover:shadow-md active:scale-95 disabled:opacity-60">
              {loading ? t('adm_btn_loading') : t('adm_btn')}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
