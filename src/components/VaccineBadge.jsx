import { useLang } from '../i18n/LangContext'

export default function VaccineBadge({ status }) {
  const { t } = useLang()

  const map = {
    upcoming:  { cls: 'badge-upcoming',  key: 'badge_upcoming' },
    due_today: { cls: 'badge-due_today', key: 'badge_due_today' },
    overdue:   { cls: 'badge-overdue',   key: 'badge_overdue' },
    completed: { cls: 'badge-completed', key: 'badge_completed' },
  }
  const { cls, key } = map[status] || map['upcoming']
  return <span className={cls}>{t(key)}</span>
}
