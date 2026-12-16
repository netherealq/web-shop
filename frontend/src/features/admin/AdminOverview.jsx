import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/endpoints'
import { ErrorNote, Loading, fmt, plural } from '../../shared/ui'

function Card({ label, value, sub, to, tone = '' }) {
  const body = (
    <div className="h-full rounded-lg border border-line bg-surface px-4 py-4 transition hover:border-muted/50">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

function Bars({ data }) {
  const max = Math.max(1, ...data.map((d) => d.deals))
  return (
    <div className="flex h-40 items-end gap-3" role="img" aria-label="Кількість угод за останні 7 днів">
      {data.map((d) => (
        <div key={d.date} className="flex h-full flex-1 flex-col justify-end text-center">
          <span className="mb-1 text-xs text-muted">{d.deals || ''}</span>
          <div className="rounded-t bg-accent/80 transition-all" style={{ height: `${Math.max(3, (d.deals / max) * 100)}%`, opacity: d.deals ? 1 : 0.25 }} />
          <span className="mt-2 text-xs text-muted">{new Date(d.date).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })}</span>
        </div>
      ))}
    </div>
  )
}

export default function AdminOverview() {
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-stats'], queryFn: adminApi.stats, refetchInterval: 15000 })
  if (isLoading) return <Loading />
  if (error) return <ErrorNote error={error} />

  return (
    <div className="space-y-6">
      {data.openDisputes > 0 && (
        <Link to="/admin/disputes" className="flex items-center justify-between gap-3 rounded-lg border border-sell/40 bg-sell/5 px-4 py-3 text-sm transition hover:bg-sell/10">
          <span><span className="font-medium text-sell">Потрібна увага:</span> {data.openDisputes} {plural(data.openDisputes, ['відкритий спір', 'відкриті спори', 'відкритих спорів'])} чекають на рішення</span>
          <span className="text-sell">Розібрати →</span>
        </Link>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card label="Користувачі" value={data.users} sub={data.blockedUsers ? `з них заблоковано: ${data.blockedUsers}` : 'усі активні'} to="/admin/users" />
        <Card label="Активні оголошення" value={data.activeAds} to="/admin/ads" />
        <Card label="Активні угоди" value={data.activeDeals} to="/admin/deals" />
        <Card label="Завершені угоди" value={data.completedDeals} tone="text-buy" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="mb-4 font-medium">Нові угоди за 7 днів</h2>
          <Bars data={data.daily} />
        </section>
        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="mb-4 font-medium">Обіг завершених угод</h2>
          {data.volume.length ? (
            <ul className="divide-y divide-line">
              {data.volume.map((v) => (
                <li key={v.fiat} className="flex items-baseline justify-between py-3">
                  <span className="text-lg font-semibold">{fmt(v.amount)} <span className="text-sm font-normal text-muted">{v.fiat}</span></span>
                  <span className="text-sm text-muted">{v.deals} {plural(v.deals, ['угода', 'угоди', 'угод'])}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">Завершених угод ще немає.</p>}
        </section>
      </div>
    </div>
  )
}
