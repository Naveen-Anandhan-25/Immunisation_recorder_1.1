import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  getParentDashboard, addChild, deleteParentAccount,
  markNotificationsRead, updatePreferences, eraseAllData, deleteChild
} from '../services/api'
import { useAuth } from '../components/AuthContext'
import { useToast } from '../components/Toast'
import { useLang } from '../i18n/LangContext'

const REMINDER_OPTIONS = [
  { key: 'notify_sms',   icon: '📱', label: 'SMS',        desc: 'Text message to your phone' },
  { key: 'notify_email', icon: '📧', label: 'Email',      desc: 'Detailed email reminder' },
  { key: 'notify_call',  icon: '📞', label: 'Voice Call', desc: 'Automated phone call' },
]

export default function Dashboard() {
  const { addToast }  = useToast()
  const { setAuth }   = useAuth()
  const { t }         = useLang()
  const navigate      = useNavigate()

  const [data, setData]                       = useState(null)
  const [loading, setLoading]                 = useState(true)
  const [showAddModal, setShowAddModal]       = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [showEraseModal, setShowEraseModal]   = useState(false)
  const [deleteChildConfirm, setDeleteChildConfirm] = useState(null) // { id, name }
  const [deletingChild, setDeletingChild]       = useState(false)
  const [form, setForm]                       = useState({ name: '', dob: '', gender: '' })
  const [saving, setSaving]                   = useState(false)
  const [deleting, setDeleting]               = useState(false)
  const [erasing, setErasing]                 = useState(false)
  const [notifications, setNotifications]     = useState([])
  const [showNotifications, setShowNotifications] = useState(false)

  // Preferences state
  const [prefs, setPrefs]         = useState({ notify_sms: true, notify_email: true, notify_call: false })
  const [prefsSaving, setPrefsSaving] = useState(false)
  const [prefsChanged, setPrefsChanged] = useState(false)

  const fetchData = async () => {
    try {
      const res = await getParentDashboard()
      setData(res.data)
      const p = res.data.parent
      const loaded = {
        notify_sms:   !!p.notify_sms,
        notify_email: !!p.notify_email,
        notify_call:  !!p.notify_call,
      }
      setPrefs(loaded)
      setPrefsChanged(false)
      const unread = res.data.notifications || []
      if (unread.length > 0) {
        setNotifications(unread)
        setShowNotifications(true)
      }
    } catch {
      addToast('Failed to load dashboard', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const togglePref = (key) => {
    setPrefs(p => {
      const next = { ...p, [key]: !p[key] }
      const anySelected = next.notify_sms || next.notify_email || next.notify_call
      if (!anySelected) {
        addToast('At least one reminder method must be selected.', 'error')
        return p
      }
      setPrefsChanged(true)
      return next
    })
  }

  const handleSavePrefs = async () => {
    setPrefsSaving(true)
    try {
      await updatePreferences(prefs)
      addToast('Reminder preferences saved!', 'success')
      setPrefsChanged(false)
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to save preferences', 'error')
    } finally {
      setPrefsSaving(false)
    }
  }

  const handleDismissNotifications = async () => {
    try { await markNotificationsRead() } catch {}
    setShowNotifications(false)
    setNotifications([])
  }

  const handleAddChild = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await addChild(form)
      addToast('Child added with vaccine schedule!', 'success')
      setShowAddModal(false)
      setForm({ name: '', dob: '', gender: '' })
      fetchData()
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to add child', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteAccount = async () => {
    setDeleting(true)
    try {
      await deleteParentAccount()
      setAuth({ role: null, loading: false })
      addToast('Your account has been deleted.', 'info')
      navigate('/')
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to delete account', 'error')
    } finally {
      setDeleting(false)
      setShowDeleteModal(false)
    }
  }

  const handleDeleteChild = async () => {
    if (!deleteChildConfirm) return
    setDeletingChild(true)
    try {
      await deleteChild(deleteChildConfirm.id)
      addToast(`${deleteChildConfirm.name} has been removed.`, 'success')
      setDeleteChildConfirm(null)
      fetchData()
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to remove child', 'error')
    } finally {
      setDeletingChild(false)
    }
  }

  const handleEraseAllData = async () => {
    setErasing(true)
    try {
      await eraseAllData()
      setAuth({ role: null, loading: false })
      addToast('All your data has been permanently erased.', 'info')
      navigate('/')
    } catch (err) {
      addToast(err.response?.data?.error || 'Failed to erase data', 'error')
    } finally {
      setErasing(false)
      setShowEraseModal(false)
    }
  }

  if (loading) return (
    <div className="flex justify-center items-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-4 border-teal-500 border-t-transparent"/>
    </div>
  )

  const { parent, children } = data

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">

      {/* ── Notification Banner ── */}
      {showNotifications && notifications.length > 0 && (
        <div className="mb-6 bg-amber-50 border border-amber-300 rounded-2xl p-4 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">🔔</span>
                <span className="font-display font-semibold text-amber-800">
                  {t('dash_notif_title')} {notifications.length} {notifications.length > 1 ? t('dash_notif_news') : t('dash_notif_new')}
                </span>
              </div>
              <ul className="space-y-2">
                {notifications.map(n => (
                  <li key={n.id} className="text-sm text-amber-700 bg-amber-100 rounded-xl px-4 py-2.5">{n.message}</li>
                ))}
              </ul>
            </div>
            <button onClick={handleDismissNotifications}
              className="text-amber-500 hover:text-amber-700 text-xl font-bold leading-none mt-0.5 flex-shrink-0">×</button>
          </div>
        </div>
      )}

      {/* ── Header ── */}
      <div className="flex justify-between items-start mb-8 flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-teal-900">{t('dash_title')}</h1>
          <p className="text-slate-500 mt-1">{t('dash_welcome')}, {parent.name} · {parent.phone}</p>
        </div>
        <div className="flex gap-3 flex-wrap">
          <button onClick={() => setShowAddModal(true)} className="btn-primary">
            {t('dash_add_child')}
          </button>
          <button onClick={() => setShowDeleteModal(true)}
            className="bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 px-5 rounded-xl transition-all duration-200 shadow-sm hover:shadow-md active:scale-95 text-sm">
            {t('dash_delete_acc')}
          </button>
          <button onClick={() => setShowEraseModal(true)}
            className="bg-slate-800 hover:bg-slate-900 text-white font-semibold py-2.5 px-5 rounded-xl transition-all duration-200 shadow-sm hover:shadow-md active:scale-95 text-sm flex items-center gap-2">
            🚪 Sign Out & Erase All Data
          </button>
        </div>
      </div>

      {/* ── Reminder Preferences Card ── */}
      <div className="card mb-8 border-teal-100">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div>
            <h2 className="font-display font-bold text-teal-900 text-lg flex items-center gap-2">
              🔔 Reminder Preferences
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">Choose how you want to be notified about upcoming vaccines</p>
          </div>
          {prefsChanged && (
            <button
              onClick={handleSavePrefs}
              disabled={prefsSaving}
              className="btn-primary text-sm py-2 px-5">
              {prefsSaving ? 'Saving…' : '💾 Save Changes'}
            </button>
          )}
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          {REMINDER_OPTIONS.map(opt => {
            const selected = prefs[opt.key]
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => togglePref(opt.key)}
                className={`flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 transition-all text-left w-full
                  ${selected
                    ? 'border-teal-500 bg-teal-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-teal-200'
                  }`}>
                {/* Checkbox */}
                <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all
                  ${selected ? 'bg-teal-500 border-teal-500' : 'border-slate-300'}`}>
                  {selected && <span className="text-white text-xs font-bold leading-none">✓</span>}
                </div>
                <span className="text-2xl">{opt.icon}</span>
                <div>
                  <div className={`font-semibold text-sm ${selected ? 'text-teal-700' : 'text-slate-600'}`}>
                    {opt.label}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{opt.desc}</div>
                </div>
              </button>
            )
          })}
        </div>

        {/* Active summary pill */}
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-400">Active:</span>
          {REMINDER_OPTIONS.filter(o => prefs[o.key]).map(o => (
            <span key={o.key}
              className="inline-flex items-center gap-1 text-xs bg-teal-100 text-teal-700 font-semibold px-2.5 py-1 rounded-full">
              {o.icon} {o.label}
            </span>
          ))}
          {!prefs.notify_sms && !prefs.notify_email && !prefs.notify_call && (
            <span className="text-xs text-red-500 font-medium">⚠️ No reminders selected</span>
          )}
        </div>
      </div>

      {/* ── Children List ── */}
      {children.length === 0 ? (
        <div className="card text-center py-16">
          <div className="text-5xl mb-4">👶</div>
          <h3 className="text-xl font-display font-semibold text-teal-800 mb-2">{t('dash_no_children')}</h3>
          <p className="text-slate-500 mb-6">{t('dash_no_children_sub')}</p>
          <button onClick={() => setShowAddModal(true)} className="btn-primary">{t('dash_add_first')}</button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {children.map(child => (
            <div key={child.id} className="card hover:shadow-md transition-all hover:border-teal-200">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-display font-semibold text-teal-800 text-xl">{child.name}</h3>
                  <p className="text-sm text-slate-400 mt-1">{t('dash_dob')}: {child.dob} · {child.gender || 'N/A'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-3xl">{child.gender === 'Male' ? '👦' : child.gender === 'Female' ? '👧' : '🧒'}</div>
                  <button
                    onClick={() => setDeleteChildConfirm({ id: child.id, name: child.name })}
                    title="Remove this child"
                    className="w-7 h-7 rounded-full bg-red-100 hover:bg-red-200 text-red-500 hover:text-red-700 flex items-center justify-center text-sm font-bold transition-all active:scale-95">
                    ×
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-5">
                <div className="bg-emerald-50 rounded-xl p-3 text-center">
                  <div className="text-xl font-display font-bold text-emerald-600">{child.stats.upcoming}</div>
                  <div className="text-xs text-emerald-700 mt-0.5">{t('dash_upcoming')}</div>
                </div>
                <div className="bg-amber-50 rounded-xl p-3 text-center">
                  <div className="text-xl font-display font-bold text-amber-600">{child.stats.due_today}</div>
                  <div className="text-xs text-amber-700 mt-0.5">{t('dash_due_today')}</div>
                </div>
                <div className="bg-red-50 rounded-xl p-3 text-center">
                  <div className="text-xl font-display font-bold text-red-500">{child.stats.overdue}</div>
                  <div className="text-xs text-red-600 mt-0.5">{t('dash_overdue')}</div>
                </div>
                <div className="bg-blue-50 rounded-xl p-3 text-center">
                  <div className="text-xl font-display font-bold text-blue-600">{child.stats.completed}</div>
                  <div className="text-xs text-blue-700 mt-0.5">{t('dash_completed')}</div>
                </div>
              </div>
              <Link to={`/child/${child.id}`}
                className="block text-xs text-teal-600 font-medium mt-4 text-right hover:underline">
                {t('dash_view')} →
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* ── Add Child Modal ── */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-display font-bold text-teal-900">{t('modal_add_title')}</h2>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 text-xl leading-none">×</button>
            </div>
            <form onSubmit={handleAddChild} className="space-y-4">
              <div>
                <label className="label">{t('modal_child_name')}</label>
                <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  required className="input" placeholder={t('modal_child_name_ph')} />
              </div>
              <div>
                <label className="label">{t('modal_dob')}</label>
                <input type="date" value={form.dob} onChange={e => setForm(p => ({ ...p, dob: e.target.value }))}
                  required className="input" max={new Date().toISOString().split('T')[0]} />
              </div>
              <div>
                <label className="label">{t('modal_gender')}</label>
                <select value={form.gender} onChange={e => setForm(p => ({ ...p, gender: e.target.value }))} className="input">
                  <option value="">{t('modal_gender_opt0')}</option>
                  <option value="Male">{t('modal_gender_opt1')}</option>
                  <option value="Female">{t('modal_gender_opt2')}</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary flex-1">{t('modal_cancel')}</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? t('modal_add_loading') : t('modal_add_btn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Delete Account Modal ── */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border-2 border-red-100">
            <div className="text-center mb-5">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">⚠️</div>
              <h2 className="text-xl font-display font-bold text-slate-900">{t('del_title')}</h2>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5 space-y-2 text-sm text-red-700">
              <p className="font-semibold">{t('del_warn1')}</p>
              <ul className="space-y-1 ml-2">
                <li>• {t('del_warn2')}</li>
                <li>• {t('del_warn3')}</li>
                <li>• {t('del_warn4')}</li>
                <li>• {t('del_warn5')}</li>
              </ul>
              <p className="font-semibold mt-2">{t('del_warn6')}</p>
            </div>
            <p className="text-sm text-slate-500 text-center mb-5">{t('del_confirm_text')}</p>
            <div className="flex gap-3">
              <button onClick={() => setShowDeleteModal(false)} className="btn-secondary flex-1">{t('del_cancel')}</button>
              <button onClick={handleDeleteAccount} disabled={deleting}
                className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 px-6 rounded-xl transition-all active:scale-95 disabled:opacity-60">
                {deleting ? t('del_loading') : t('del_btn')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── Delete Child Modal ── */}
      {deleteChildConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border-2 border-red-100">
            <div className="text-center mb-5">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">👶</div>
              <h2 className="text-xl font-display font-bold text-slate-900">Remove Child?</h2>
              <p className="text-slate-500 text-sm mt-2">
                You are about to remove <span className="font-semibold text-slate-800">{deleteChildConfirm.name}</span> from your account.
              </p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5 text-sm text-red-700 space-y-1">
              <p className="font-semibold">This will permanently remove:</p>
              <ul className="ml-2 space-y-1">
                <li>• {deleteChildConfirm.name}'s profile</li>
                <li>• All vaccine records for this child</li>
              </ul>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setDeleteChildConfirm(null)} disabled={deletingChild}
                className="btn-secondary flex-1">Cancel</button>
              <button onClick={handleDeleteChild} disabled={deletingChild}
                className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 px-6 rounded-xl transition-all active:scale-95 disabled:opacity-60">
                {deletingChild ? 'Removing…' : '🗑️ Remove Child'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Sign Out & Erase All Data Modal ── */}
      {showEraseModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border-2 border-slate-800">

            <div className="text-center mb-5">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">🚪</div>
              <h2 className="text-xl font-display font-bold text-slate-900">Sign Out & Erase All Data?</h2>
              <p className="text-slate-500 text-sm mt-2">This is different from a regular logout.</p>
            </div>

            {/* Comparison */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                <div className="text-lg mb-1">🔒</div>
                <div className="text-xs font-bold text-slate-600 mb-1">Regular Logout</div>
                <div className="text-xs text-slate-400 leading-relaxed">Signs you out. Your data stays saved for next login.</div>
              </div>
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-center">
                <div className="text-lg mb-1">🗑️</div>
                <div className="text-xs font-bold text-red-600 mb-1">Erase & Sign Out</div>
                <div className="text-xs text-red-400 leading-relaxed">Signs you out AND deletes everything permanently.</div>
              </div>
            </div>

            {/* What gets deleted */}
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5">
              <p className="text-sm font-bold text-red-700 mb-2">🗑️ Permanently deleted from database:</p>
              <ul className="space-y-1.5 text-sm text-red-600">
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0"></span>
                  Your parent account &amp; login credentials
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0"></span>
                  All {data?.children?.length || 0} registered child profile{(data?.children?.length || 0) !== 1 ? 's' : ''}
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0"></span>
                  All vaccine records &amp; history
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400 flex-shrink-0"></span>
                  All notifications &amp; reminders
                </li>
              </ul>
              <p className="text-xs font-bold text-red-700 mt-3 pt-3 border-t border-red-200">
                ⚠️ This cannot be undone. There is no recovery.
              </p>
            </div>

            {/* Type to confirm */}
            <EraseConfirmInput
              onConfirmed={handleEraseAllData}
              onCancel={() => setShowEraseModal(false)}
              erasing={erasing}
            />
          </div>
        </div>
      )}
    </div>
  )
}

// ── Erase Confirm Sub-component — requires typing "ERASE" ──────────────────
function EraseConfirmInput({ onConfirmed, onCancel, erasing }) {
  const [typed, setTyped] = useState('')
  const confirmed = typed.trim() === 'ERASE'

  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        Type <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-red-600">ERASE</span> to confirm:
      </label>
      <input
        value={typed}
        onChange={e => setTyped(e.target.value)}
        placeholder="Type ERASE here"
        className={`w-full border-2 rounded-xl px-4 py-2.5 text-sm font-mono mb-4 outline-none transition-all
          ${confirmed
            ? 'border-red-500 bg-red-50 text-red-700'
            : 'border-slate-200 focus:border-slate-400'
          }`}
      />
      <div className="flex gap-3">
        <button
          onClick={onCancel}
          disabled={erasing}
          className="btn-secondary flex-1">
          Cancel
        </button>
        <button
          onClick={onConfirmed}
          disabled={!confirmed || erasing}
          className={`flex-1 font-semibold py-2.5 px-6 rounded-xl transition-all duration-200 active:scale-95
            ${confirmed && !erasing
              ? 'bg-slate-800 hover:bg-slate-900 text-white shadow-sm'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}>
          {erasing ? 'Erasing…' : '🚪 Sign Out & Erase'}
        </button>
      </div>
    </div>
  )
}
