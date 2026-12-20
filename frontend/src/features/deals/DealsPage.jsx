import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { dealsApi } from '../../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { ACTIVE_DEAL_STATUSES } from '../../shared/constants'
import { Empty, ErrorNote, Loading, PageTitle, StatusMark, fmt, fmtDate } from '../../shared/ui'

export default function DealsPage() {
  const { user } = useAuth()
  const [tab, setTab] = useState('active')
  const { data, isLoading, error } = useQuery({ queryKey: ['deals'], queryFn: dealsApi.list, refetchInterval: 10000 })
  const isActive = (d) => ACTIVE_DEAL_STATUSES.includes(d.status)
  const list = data?.filter((d) => (tab === 'active' ? isActive(d) : !isActive(d)))
  const activeCount = data?.filter(isActive).length ?? 0

  const tabBtn = (v, label) => (
    <button role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={`border-b-2 px-1 pb-2 text-sm font-medium transition ${tab === v ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{label}</button>
  )

  return (
    <div>
      <PageTitle>Угоди</PageTitle>
      <div role="tablist" className="mt-5 flex gap-6">
        {tabBtn('active', `Активні${activeCount ? ` (${activeCount})` : ''}`)}
        {tabBtn('done', 'Історія')}
      </div>
      <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface">
        {isLoading ? <Loading /> : error ? <div className="p-4"><ErrorNote error={error} /></div> : !list.length ? (
          <Empty title={tab === 'active' ? 'Активних угод немає' : 'Історія порожня'}>
            {tab === 'active' ? (<>Оберіть оголошення <Link to="/" className="text-accent hover:underline">на ринку</Link>, щоб почати угоду.</>) : 'Завершені та скасовані угоди зʼявляться тут.'}
          </Empty>
        ) : (
          <table className="stack-table w-full min-w-[680px] text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-normal">Угода</th>
                <th className="px-4 py-3 font-normal">Сума</th>
                <th className="px-4 py-3 font-normal">Контрагент</th>
                <th className="px-4 py-3 font-normal">Статус</th>
                <th className="px-4 py-3 font-normal">Створено</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((d) => {
                const isBuyer = d.buyerId === user.id
                return (
                  <tr key={d.id} className="transition hover:bg-raised/30">
                    <td className="px-4 py-4">
                      <Link to={`/deals/${d.id}`} className={`font-medium hover:underline ${isBuyer ? 'text-buy' : 'text-sell'}`}>
                        {isBuyer ? 'Купівля' : 'Продаж'} {fmt(d.amountCrypto, 6)} {d.asset}
                      </Link>
                    </td>
                    <td data-label="Сума" className="px-4 py-4">{fmt(d.amountFiat)} {d.fiat}</td>
                    <td data-label="Контрагент" className="px-4 py-4 text-muted">{isBuyer ? d.sellerName : d.buyerName}</td>
                    <td className="px-4 py-4"><StatusMark status={d.status} /></td>
                    <td data-label="Створено" className="px-4 py-4 text-muted">{fmtDate(d.createdAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
