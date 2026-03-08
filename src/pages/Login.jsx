import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { loginParent } from '../services/api'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/Toast'
import { useLang } from '../i18n/LangContext'

export default function Login() {
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const { addToast } = useToast()
  const { t } = useLang()
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)

  const handleChange = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await loginParent(form)
      await refresh()
      addToast('Welcome back!', 'success')
      navigate('/dashboard')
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
          <div className="w-14 h-14 bg-teal-100 rounded-2xl flex items-center justify-center text-2xl mx-auto mb-4">🔐</div>
          <h1 className="text-3xl font-display font-bold text-teal-900">{t('login_title')}</h1>
          <p className="text-slate-500 mt-2">{t('login_subtitle')}</p>
        </div>
        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">{t('login_email')}</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} required
                className="input" placeholder="jane@example.com" />
            </div>
            <div>
              <label className="label">{t('login_password')}</label>
              <input name="password" type="password" value={form.password} onChange={handleChange} required
                className="input" placeholder="Your password" />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
              {loading ? t('login_btn_loading') : t('login_btn')}
            </button>
          </form>
          <p className="text-center text-sm text-slate-500 mt-4">
            {t('login_no_account')} <Link to="/register" className="text-teal-600 font-medium hover:underline">{t('login_create')}</Link>
          </p>
        </div>
        <p className="text-center text-sm text-slate-400 mt-4">
          {t('login_admin_link')} <Link to="/admin/login" className="text-slate-500 hover:underline">{t('login_admin_btn')}</Link>
        </p>
      </div>
    </div>
  )
}
