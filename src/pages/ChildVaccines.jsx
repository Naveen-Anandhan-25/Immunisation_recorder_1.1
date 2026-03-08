import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { getChildVaccines, markVaccineComplete } from '../services/api'
import VaccineBadge from '../components/VaccineBadge'
import { useToast } from '../components/Toast'
import { useLang } from '../i18n/LangContext'

const STATUS_ORDER = { overdue: 0, due_today: 1, upcoming: 2, completed: 3 }

export default function ChildVaccines() {
  const { id } = useParams()
  const { addToast } = useToast()
  const { t } = useLang()
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [marking, setMarking] = useState(null)
  const [filter, setFilter]   = useState('all')

  const fetchData = async () => {
    try {
      const res = await getChildVaccines(id)
      setData(res.data)
    } catch {
      addToast('Failed to load vaccine records', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [id])

  const handleMarkComplete = async (recordId) => {
    setMarking(recordId)
    try {
      await markVaccineComplete(recordId)
      addToast('Vaccine marked as completed!', 'success')
      fetchData()
    } catch {
      addToast('Failed to update record', 'error')
    } finally {
      setMarking(null)
    }
  }

  if (loading) return (
    <div className="flex justify-center items-center h-64">
      <div className="animate-spin rounded-full h-10 w-10 border-4 border-teal-500 border-t-transparent"/>
    </div>
  )

  const { child, vaccines } = data
  const sorted   = [...vaccines].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
  const filtered = filter === 'all' ? sorted : sorted.filter(v => v.status === filter)
  const counts   = vaccines.reduce((acc, v) => { acc[v.status] = (acc[v.status] || 0) + 1; return acc }, {})

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <Link to="/dashboard" className="text-teal-600 text-sm font-medium hover:underline mb-6 block">
        {t('cv_back')}
      </Link>

      {/* Child header */}
      <div className="card mb-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-teal-100 rounded-2xl flex items-center justify-center text-3xl">
            {child.gender === 'Male' ? '👦' : child.gender === 'Female' ? '👧' : '🧒'}
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-teal-900">{child.name}</h1>
            <p className="text-slate-500 text-sm">{t('cv_dob')}: {child.dob}</p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 mt-5">
          {[
            { key: 'upcoming',  label: t('dash_upcoming'),  color: 'emerald' },
            { key: 'due_today', label: t('dash_due_today'), color: 'amber' },
            { key: 'overdue',   label: t('dash_overdue'),   color: 'red' },
            { key: 'completed', label: t('dash_completed'), color: 'blue' },
          ].map(({ key, label, color }) => (
            <div key={key}
              className={`bg-${color}-50 rounded-xl p-3 text-center cursor-pointer border-2 transition-all ${filter === key ? `border-${color}-400` : 'border-transparent'}`}
              onClick={() => setFilter(filter === key ? 'all' : key)}>
              <div className={`text-2xl font-display font-bold text-${color}-600`}>{counts[key] || 0}</div>
              <div className={`text-xs text-${color}-700 mt-0.5`}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {[
          { key: 'all',      label: t('cv_filter_all') },
          { key: 'overdue',  label: t('badge_overdue') },
          { key: 'due_today',label: t('cv_filter_due') },
          { key: 'upcoming', label: t('badge_upcoming') },
          { key: 'completed',label: t('badge_completed') },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setFilter(key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${filter === key ? 'bg-teal-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:border-teal-300'}`}>
            {label}
          </button>
        ))}
      </div>

      {/* Vaccine list */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="card text-center py-10 text-slate-400">{t('cv_no_vaccines')}</div>
        )}
        {filtered.map(v => (
          <div key={v.id}
            className={`card flex items-center justify-between gap-4 flex-wrap transition-all
              ${v.status === 'overdue'   ? 'border-l-4 border-l-red-400' :
                v.status === 'due_today' ? 'border-l-4 border-l-amber-400' :
                v.status === 'completed' ? 'border-l-4 border-l-blue-400' :
                'border-l-4 border-l-emerald-400'}`}>
            <div>
              <div className="flex items-center gap-3">
                <span className="font-display font-semibold text-slate-800 text-lg">{v.vaccine_name}</span>
                <VaccineBadge status={v.status} />
              </div>
              <p className="text-sm text-slate-400 mt-1">
                {t('cv_due')}: <span className="font-medium text-slate-600">{v.due_date}</span>
                {v.completed && v.completed_at && (
                  <span className="ml-3 text-blue-500">✓ {t('cv_completed_on')} {v.completed_at.slice(0,10)}</span>
                )}
              </p>
            </div>
            {!v.completed && (
              <button onClick={() => handleMarkComplete(v.id)} disabled={marking === v.id}
                className="bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold py-2 px-5 rounded-xl transition-all active:scale-95 disabled:opacity-50">
                {marking === v.id ? t('cv_marking') : t('cv_mark_done')}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
