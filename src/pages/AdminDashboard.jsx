import { useState, useEffect } from 'react'
import { getAdminDashboard, adminSendSMS, adminMakeCall, adminDeleteVaccine, adminSendEmail } from '../services/api'
import VaccineBadge from '../components/VaccineBadge'
import { useToast } from '../components/Toast'
import { useLang } from '../i18n/LangContext'

export default function AdminDashboard() {
  const { addToast } = useToast()
  const { t } = useLang()
  const [data, setData]         = useState(null)
  const [loading, setLoading]   = useState(true)
  const [action, setAction]     = useState(null)
  const [search, setSearch]     = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [deleteConfirm, setDeleteConfirm] = useState(null)

  const fetchData = () => {
    getAdminDashboard()
      .then(res => setData(res.data))
      .catch(() => addToast('Failed to load admin data', 'error'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [])

  const handleSMS = async (recordId) => {
    setAction({ id: recordId, type: 'sms' })
    try {
      await adminSendSMS(recordId)
      addToast('SMS sent successfully!', 'success')
    } catch (err) {
      addToast(err.response?.data?.error || 'SMS failed', 'error')
    } finally { setAction(null) }
  }

  const handleCall = async (recordId) => {
    setAction({ id: recordId, type: 'call' })
    try {
      await adminMakeCall(recordId)
      addToast('Voice call initiated!', 'success')
    } catch (err) {
      addToast(err.response?.data?.error || 'Call failed', 'error')
    } finally { setAction(null) }
  }

  const handleEmail = async (recordId) => {
    setAction({ id: recordId, type: 'email' })
    try {
      await adminSendEmail(recordId)
      addToast('Email sent successfully!', 'success')
      fetchData()
    } catch (err) {
      addToast(err.response?.data?.error || 'Email failed — check Gmail credentials', 'error')
    } finally { setAction(null) }
  }

  const handleDeleteVaccine = async () => {
    if (!deleteConfirm) return
    setAction({ id: deleteConfirm.id, type: 'delete' })
    try {
      await adminDeleteVaccine(deleteConfirm.id)
      addToast('Vaccine record deleted successfully.', 'success')
      setDeleteConfirm(null)
      fetchData()
    } catch (err) {
      addToast(err.response?.data?.error || 'Delete failed', 'error')
    } finally { setAction(null) }
  }

  if (loading) return (
    <div className="flex justify-center items-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-4 border-teal-500 border-t-transparent"/>
    </div>
  )

  const { stats, records } = data
  const today = new Date().toISOString().split('T')[0]
  const getStatus = (r) => {
    if (r.completed) return 'completed'
    if (r.due_date === today) return 'due_today'
    if (r.due_date < today) return 'overdue'
    return 'upcoming'
  }

  const filtered = records.filter(r => {
    const status = getStatus(r)
    const matchSearch = (
      r.child_name.toLowerCase().includes(search.toLowerCase()) ||
      r.parent_name.toLowerCase().includes(search.toLowerCase()) ||
      r.vaccine_name.toLowerCase().includes(search.toLowerCase())
    )
    return matchSearch && (filterStatus === 'all' || status === filterStatus)
  })

  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-display font-bold text-slate-900 mb-2">{t('adm_dash_title')}</h1>
      <p className="text-slate-500 mb-8">{t('adm_dash_sub')}</p>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        {[
          { label: t('adm_parents'),   value: stats.total_parents,  color: 'teal',  icon: '👨‍👩‍👧' },
          { label: t('adm_children'),  value: stats.total_children, color: 'teal',  icon: '👶' },
          { label: t('adm_vaccines'),  value: stats.total_vaccines, color: 'slate', icon: '💉' },
          { label: t('adm_completed'), value: stats.completed,      color: 'blue',  icon: '✅' },
          { label: t('adm_due_today'), value: stats.due_today,      color: 'amber', icon: '📅' },
          { label: t('adm_overdue'),   value: stats.overdue,        color: 'red',   icon: '⚠️' },
        ].map(({ label, value, color, icon }) => (
          <div key={label} className="card text-center py-4">
            <div className="text-2xl mb-1">{icon}</div>
            <div className={`text-2xl font-display font-bold text-${color}-600`}>{value}</div>
            <div className="text-xs text-slate-500 mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <span className="text-xs text-slate-500 font-medium">{t('adm_legend')}</span>
        <span className="flex items-center gap-1.5 text-xs text-slate-500">
          <span className="w-3 h-3 rounded-full bg-red-200 inline-block"></span> {t('adm_legend_dep')}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-slate-500">
          <span className="w-3 h-3 rounded-full bg-teal-400 inline-block"></span> {t('adm_legend_act')}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-slate-500">
          <span className="w-3 h-3 rounded-full bg-purple-400 inline-block"></span> Email sent
        </span>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-5 flex-wrap">
        <input value={search} onChange={e => setSearch(e.target.value)}
          className="input max-w-xs" placeholder={t('adm_search')} />
        <div className="flex gap-2 flex-wrap">
          {[
            { key: 'all',       label: t('cv_filter_all') },
            { key: 'overdue',   label: t('badge_overdue') },
            { key: 'due_today', label: t('cv_filter_due') },
            { key: 'upcoming',  label: t('badge_upcoming') },
            { key: 'completed', label: t('badge_completed') },
          ].map(({ key, label }) => (
            <button key={key} onClick={() => setFilterStatus(key)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${filterStatus === key ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-400'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                {[t('adm_col_child'), t('adm_col_parent'), t('adm_col_phone'), t('adm_col_vaccine'), t('adm_col_due'), t('adm_col_status'), t('adm_col_actions')].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="text-center py-10 text-slate-400">{t('adm_no_records')}</td></tr>
              )}
              {filtered.map(r => {
                const status = getStatus(r)
                const isActing = action?.id === r.id
                const isDeprecated = !!r.parent_is_deleted
                return (
                  <tr key={r.id} className={`transition-colors ${isDeprecated ? 'bg-red-50/60' : status === 'overdue' ? 'bg-red-50/30 hover:bg-red-50/50' : status === 'due_today' ? 'bg-amber-50/30 hover:bg-amber-50/50' : 'hover:bg-slate-50'}`}>

                    <td className={`px-4 py-3 font-medium ${isDeprecated ? 'line-through text-slate-400' : 'text-slate-800'}`}>{r.child_name}</td>

                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <span className={`font-medium ${isDeprecated ? 'line-through text-slate-400' : 'text-slate-700'}`}>{r.parent_name}</span>
                        <span className={`text-xs ${isDeprecated ? 'line-through text-slate-400' : 'text-slate-400'}`}>{r.parent_email}</span>
                        {isDeprecated && (
                          <span className="inline-flex items-center gap-1 text-xs bg-red-100 text-red-600 font-semibold px-2 py-0.5 rounded-full w-fit">
                            {t('adm_deprecated')}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className={`px-4 py-3 font-mono text-xs ${isDeprecated ? 'line-through text-slate-400' : 'text-slate-500'}`}>{r.phone}</td>
                    <td className={`px-4 py-3 font-medium ${isDeprecated ? 'line-through text-slate-400' : 'text-teal-700'}`}>{r.vaccine_name}</td>
                    <td className={`px-4 py-3 ${isDeprecated ? 'text-slate-400' : 'text-slate-600'}`}>{r.due_date}</td>

                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        {isDeprecated ? <span className="text-xs text-slate-400 italic">—</span> : <VaccineBadge status={status} />}
                        {r.email_sent ? (
                          <span className="text-xs text-purple-500 font-medium">📧 Email sent</span>
                        ) : null}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex gap-1.5 flex-wrap">

                        {/* SMS */}
                        {!r.completed && (
                          <button onClick={() => !isDeprecated && handleSMS(r.id)}
                            disabled={!!action || isDeprecated}
                            title={isDeprecated ? 'Cannot SMS deleted account' : 'Send SMS'}
                            className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all
                              ${isDeprecated ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-teal-100 hover:bg-teal-200 text-teal-700 active:scale-95'}
                              disabled:opacity-50`}>
                            {isActing && action.type === 'sms' ? '…' : t('adm_sms')}
                          </button>
                        )}

                        {/* Call */}
                        {!r.completed && (
                          <button onClick={() => !isDeprecated && handleCall(r.id)}
                            disabled={!!action || isDeprecated}
                            title={isDeprecated ? 'Cannot call deleted account' : 'Make call'}
                            className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all
                              ${isDeprecated ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-blue-100 hover:bg-blue-200 text-blue-700 active:scale-95'}
                              disabled:opacity-50`}>
                            {isActing && action.type === 'call' ? '…' : t('adm_call')}
                          </button>
                        )}

                        {/* Email */}
                        {!r.completed && (
                          <button onClick={() => !isDeprecated && handleEmail(r.id)}
                            disabled={!!action || isDeprecated}
                            title={isDeprecated ? 'Cannot email deleted account' : `Send email to ${r.parent_email}`}
                            className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-all
                              ${isDeprecated ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : r.email_sent ? 'bg-purple-100 hover:bg-purple-200 text-purple-700 active:scale-95'
                                : 'bg-violet-100 hover:bg-violet-200 text-violet-700 active:scale-95'}
                              disabled:opacity-50`}>
                            {isActing && action.type === 'email' ? '…' : r.email_sent ? '📧 Resend' : '📧 Email'}
                          </button>
                        )}

                        {/* Delete */}
                        <button onClick={() => setDeleteConfirm({ id: r.id, vaccine_name: r.vaccine_name, child_name: r.child_name, completed: r.completed })}
                          disabled={!!action}
                          className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-600 transition-all active:scale-95 disabled:opacity-50">
                          {t('adm_delete')}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border-2 border-red-100">
            <div className="text-center mb-5">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center text-3xl mx-auto mb-4">🗑️</div>
              <h2 className="text-xl font-display font-bold text-slate-900">{t('adm_del_title')}</h2>
              <p className="text-slate-500 text-sm mt-2">
                {t('adm_del_sub1')} <span className="font-semibold text-red-600">{deleteConfirm.vaccine_name}</span> {t('adm_del_sub2')} <span className="font-semibold">{deleteConfirm.child_name}</span>.
              </p>
            </div>
            <div className={`rounded-xl p-4 mb-5 text-sm ${deleteConfirm.completed ? 'bg-blue-50 border border-blue-200 text-blue-700' : 'bg-amber-50 border border-amber-200 text-amber-700'}`}>
              {deleteConfirm.completed ? t('adm_del_completed') : t('adm_del_pending')}
            </div>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="btn-secondary flex-1">{t('adm_del_cancel')}</button>
              <button onClick={handleDeleteVaccine} disabled={!!action}
                className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 px-6 rounded-xl transition-all active:scale-95 disabled:opacity-60">
                {action?.type === 'delete' ? t('adm_del_loading') : t('adm_del_btn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
