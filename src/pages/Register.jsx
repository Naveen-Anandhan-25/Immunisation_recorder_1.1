import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { registerParent } from '../services/api'
import { useToast } from '../components/Toast'
import { useLang } from '../i18n/LangContext'

const COUNTRY_CODES = [
  { code: '+1',   flag: '🇺🇸', name: 'United States' },
  { code: '+44',  flag: '🇬🇧', name: 'United Kingdom' },
  { code: '+91',  flag: '🇮🇳', name: 'India' },
  { code: '+234', flag: '🇳🇬', name: 'Nigeria' },
  { code: '+254', flag: '🇰🇪', name: 'Kenya' },
  { code: '+255', flag: '🇹🇿', name: 'Tanzania' },
  { code: '+63',  flag: '🇵🇭', name: 'Philippines' },
  { code: '+62',  flag: '🇮🇩', name: 'Indonesia' },
  { code: '+880', flag: '🇧🇩', name: 'Bangladesh' },
  { code: '+92',  flag: '🇵🇰', name: 'Pakistan' },
]

const REMINDER_OPTIONS = [
  { key: 'notify_sms',   icon: '📱', label: 'SMS',        desc: 'Text message to your phone' },
  { key: 'notify_email', icon: '📧', label: 'Email',      desc: 'Email with full details' },
  { key: 'notify_call',  icon: '📞', label: 'Voice Call', desc: 'Automated phone call' },
]

export default function Register() {
  const navigate    = useNavigate()
  const { addToast } = useToast()
  const { t }       = useLang()

  const [form, setForm] = useState({
    name: '', email: '', countryCode: '+91', phone: '', password: '', confirmPassword: '',
    notify_sms: true, notify_email: true, notify_call: false,
  })
  const [loading, setLoading] = useState(false)

  const handleChange = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }))

  const togglePref = (key) => {
    setForm(p => {
      const next = { ...p, [key]: !p[key] }
      // Ensure at least one is selected
      const anySelected = next.notify_sms || next.notify_email || next.notify_call
      if (!anySelected) return p
      return next
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password !== form.confirmPassword) {
      addToast('Passwords do not match', 'error'); return
    }
    if (!form.notify_sms && !form.notify_email && !form.notify_call) {
      addToast('Please select at least one reminder method', 'error'); return
    }
    setLoading(true)
    try {
      await registerParent({
        name:         form.name,
        email:        form.email,
        phone:        form.countryCode + form.phone,
        password:     form.password,
        notify_sms:   form.notify_sms,
        notify_email: form.notify_email,
        notify_call:  form.notify_call,
      })
      addToast('Registration successful! Please log in.', 'success')
      navigate('/login')
    } catch (err) {
      addToast(err.response?.data?.error || 'Registration failed', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-teal-100 rounded-2xl flex items-center justify-center text-2xl mx-auto mb-4">💉</div>
          <h1 className="text-3xl font-display font-bold text-teal-900">{t('reg_title')}</h1>
          <p className="text-slate-500 mt-2">{t('reg_subtitle')}</p>
        </div>

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Name */}
            <div>
              <label className="label">{t('reg_name')}</label>
              <input name="name" value={form.name} onChange={handleChange} required
                className="input" placeholder="Jane Smith" />
            </div>

            {/* Email */}
            <div>
              <label className="label">{t('reg_email')}</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} required
                className="input" placeholder="jane@example.com" />
            </div>

            {/* Phone */}
            <div>
              <label className="label">{t('reg_phone')}</label>
              <div className="flex gap-2">
                <select name="countryCode" value={form.countryCode} onChange={handleChange}
                  className="input w-36 flex-shrink-0">
                  {COUNTRY_CODES.map(c => (
                    <option key={c.code} value={c.code}>{c.flag} {c.code}</option>
                  ))}
                </select>
                <input name="phone" value={form.phone} onChange={handleChange} required
                  className="input" placeholder="555 123 4567" />
              </div>
              <p className="text-xs text-slate-400 mt-1">{t('reg_phone_hint')}</p>
            </div>

            {/* Password */}
            <div>
              <label className="label">{t('reg_password')}</label>
              <input name="password" type="password" value={form.password} onChange={handleChange}
                required minLength={6} className="input" placeholder={t('reg_password_hint')} />
            </div>
            <div>
              <label className="label">{t('reg_confirm')}</label>
              <input name="confirmPassword" type="password" value={form.confirmPassword}
                onChange={handleChange} required className="input" placeholder={t('reg_confirm')} />
            </div>

            {/* ── Reminder Preferences ── */}
            <div className="pt-2">
              <label className="label mb-3">How would you like to receive reminders?</label>
              <div className="space-y-2">
                {REMINDER_OPTIONS.map(opt => {
                  const selected = form[opt.key]
                  return (
                    <button
                      type="button"
                      key={opt.key}
                      onClick={() => togglePref(opt.key)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all text-left
                        ${selected
                          ? 'border-teal-500 bg-teal-50'
                          : 'border-slate-200 bg-white hover:border-teal-200'
                        }`}>
                      {/* Checkbox */}
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all
                        ${selected ? 'bg-teal-500 border-teal-500' : 'border-slate-300'}`}>
                        {selected && <span className="text-white text-xs font-bold">✓</span>}
                      </div>
                      <span className="text-xl">{opt.icon}</span>
                      <div>
                        <div className={`font-semibold text-sm ${selected ? 'text-teal-700' : 'text-slate-700'}`}>
                          {opt.label}
                        </div>
                        <div className="text-xs text-slate-400">{opt.desc}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
              <p className="text-xs text-slate-400 mt-2">Select at least one. You can change this later in your dashboard.</p>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
              {loading ? t('reg_btn_loading') : t('reg_btn')}
            </button>
          </form>

          <p className="text-center text-sm text-slate-500 mt-4">
            {t('reg_have_account')} <Link to="/login" className="text-teal-600 font-medium hover:underline">{t('reg_signin')}</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
