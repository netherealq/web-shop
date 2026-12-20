import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { adminApi } from '../../api/endpoints'
import { Empty, ErrorNote, Loading, STATUS, Select, StatusMark, fmt, fmtDate } from '../../shared/ui'

export default function AdminDealsPage() {
  const [status, setStatus] = useState('')
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-deals', status], queryFn: () => adminApi.deals({ status }), refetchInterval: 10000 })
  return (
    <div className="space-y-4">
      <div className="max-w-xs">
        <Select aria-label="Статус угоди" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Усі статуси</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        {isLoading ? <Loading /> : error ? <div className="p-4"><ErrorNote error={error} /></div> : !data.length ? <Empty title="Угод немає" /> : (
          <table className="stack-table w-full min-w-[760px] text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-normal">Угода</th>
                <th className="px-4 py-3 font-normal">Сума</th>
                <th className="px-4 py-3 font-normal">Покупець → Продавець</th>
                <th className="px-4 py-3 font-normal">Статус</th>
                <th className="px-4 py-3 font-normal">Створено</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((d) => (
                <tr key={d.id} className="transition hover:bg-raised/30">
                  <td className="px-4 py-3"><Link to={`/deals/${d.id}`} className="font-medium hover:text-accent hover:underline">{fmt(d.amountCrypto, 6)} {d.asset}</Link></td>
                  <td data-label="Сума" className="px-4 py-3">{fmt(d.amountFiat)} {d.fiat}</td>
                  <td data-label="Покупець → Продавець" className="px-4 py-3 text-muted">{d.buyerName} → {d.sellerName}</td>
                  <td className="px-4 py-3"><StatusMark status={d.status} /></td>
                  <td data-label="Створено" className="px-4 py-3 text-muted">{fmtDate(d.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
