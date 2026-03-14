import { Link } from 'react-router-dom'
import { useLang } from '../i18n/LangContext'

export default function Home() {
  const { t } = useLang()

  const features = [
    { icon: '📅', title: t('home_f1_title'), desc: t('home_f1_desc') },
    { icon: '📲', title: t('home_f2_title'), desc: t('home_f2_desc') },
    { icon: '📞', title: t('home_f3_title'), desc: t('home_f3_desc') },
    { icon: '🎯', title: t('home_f4_title'), desc: t('home_f4_desc') },
  ]

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 bg-teal-100 text-teal-700 text-sm font-semibold px-4 py-1.5 rounded-full mb-6">
          <span>🌍</span> {t('home_badge')}
        </div>
        <h1 className="text-5xl md:text-6xl font-display font-bold text-teal-900 leading-tight mb-6">
          {t('home_title1')}<br />
          <span className="text-teal-500">{t('home_title2')}</span> {t('home_title3')}
        </h1>
        <p className="text-lg text-slate-500 max-w-xl mx-auto mb-10">
          {t('home_subtitle')}
        </p>
        <div className="flex justify-center gap-4 flex-wrap">
          <Link to="/register" className="btn-primary text-base py-3 px-8">{t('home_cta_start')}</Link>
          <Link to="/login"    className="btn-secondary text-base py-3 px-8">{t('home_cta_login')}</Link>
        </div>
      </section>

      {/* Stats */}
      <section className="bg-teal-600 py-12">
        <div className="max-w-4xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8 text-center text-white">
          {[
            ['7',        t('home_stat1')],
            ['3',        t('home_stat2')],
            ['SMS + Call', t('home_stat3')],
            ['100%',     t('home_stat4')],
          ].map(([val, label]) => (
            <div key={label}>
              <div className="text-3xl font-display font-bold">{val}</div>
              <div className="text-teal-200 text-sm mt-1">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-4 py-20">
        <h2 className="text-3xl font-display font-bold text-center text-teal-900 mb-12">
          {t('home_features_title')}
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map(f => (
            <div key={f.title} className="card hover:shadow-md transition-shadow">
              <div className="text-3xl mb-4">{f.icon}</div>
              <h3 className="font-display font-semibold text-teal-800 mb-2">{f.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Vaccine Schedule */}
      <section className="bg-white border-y border-teal-100 py-16">
        <div className="max-w-3xl mx-auto px-4">
          <h2 className="text-3xl font-display font-bold text-center text-teal-900 mb-10">
            {t('home_schedule_title')}
          </h2>
          <div className="space-y-3">
            {[
              [t('v_bcg'),     t('at_birth'), 'https://www.who.int/news-room/fact-sheets/detail/tuberculosis'],
              [t('v_hepb'),    t('at_birth'), 'https://www.who.int/news-room/fact-sheets/detail/hepatitis-b'],
              [t('v_opv'),     t('weeks_6'),  'https://www.who.int/news-room/fact-sheets/detail/poliomyelitis'],
              [t('v_dpt'),     t('weeks_6'),  'https://www.who.int/news-room/fact-sheets/detail/diphtheria'],
              [t('v_hib'),     t('weeks_6'),  'https://www.who.int/news-room/fact-sheets/detail/haemophilus-influenzae-type-b-(hib)-meningitis'],
              [t('v_mmr'),     t('months_9'), 'https://www.who.int/news-room/fact-sheets/detail/measles'],
              [t('v_typhoid'), t('years_2'),  'https://www.who.int/news-room/fact-sheets/detail/typhoid'],
            ].map(([v, time, url]) => (
              <div key={v} className="flex items-center justify-between py-3 px-5 rounded-xl bg-teal-50 border border-teal-100 hover:bg-teal-100 transition-colors">
                <a href={url} target="_blank" rel="noopener noreferrer"
                  className="font-semibold text-teal-700 hover:text-teal-500 hover:underline flex items-center gap-1.5">
                  {v}
                  <span className="text-xs text-teal-400">↗</span>
                </a>
                <span className="text-sm text-slate-500">{time}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-2xl mx-auto px-4 py-20 text-center">
        <h2 className="text-3xl font-display font-bold text-teal-900 mb-4">{t('home_cta2_title')}</h2>
        <p className="text-slate-500 mb-8">{t('home_cta2_sub')}</p>
        <Link to="/register" className="btn-primary text-base py-3 px-10">{t('home_cta2_btn')}</Link>
      </section>
    </div>
  )
}
