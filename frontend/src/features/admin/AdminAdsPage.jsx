import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../api/endpoints'
import { useToast } from '../../shared/toast'
import { Avatar, Button, ConfirmDialog, Empty, ErrorNote, Loading, Select, fmt } from '../../shared/ui'

export default function AdminAdsPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const [status, setStatus] = useState('active')
  const [target, setTarget] = useState(null)
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-ads', status], queryFn: () => adminApi.ads({ status }) })
  const close = useMutation({
    mutationFn: (id) => adminApi.closeAd(id),
    onSuccess: () => { setTarget(null); toast.success('Оголошення закрито'); ['admin-ads', 'admin-stats', 'ads', 'ads-summary'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })) },
    onError: (e) => { setTarget(null); toast.error(e.message) },
  })
  return (
    <div className="space-y-4">
      <div className="max-w-xs">
        <Select aria-label="Статус оголошення" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">Активні</option>
          <option value="closed">Закриті</option>
          <option value="">Усі</option>
        </Select>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        {isLoading ? <Loading /> : error ? <div className="p-4"><ErrorNote error={error} /></div> : !data.length ? <Empty title="Оголошень немає" /> : (
          <table className="stack-table w-full min-w-[820px] text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-normal">Автор</th>
                <th className="px-4 py-3 font-normal">Тип</th>
                <th className="px-4 py-3 font-normal">Ціна</th>
                <th className="px-4 py-3 font-normal">Залишок і ліміти</th>
                <th className="px-4 py-3 font-normal">Статус</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((ad) => (
                <tr key={ad.id} className="transition hover:bg-raised/20">
                  <td className="px-4 py-3"><span className="flex items-center gap-2"><Avatar name={ad.username} size={28} />{ad.username}</span></td>
                  <td className={`px-4 py-3 font-medium ${ad.side === 'sell' ? 'text-sell' : 'text-buy'}`}>{ad.side === 'sell' ? 'Продаж' : 'Купівля'} {ad.asset}</td>
                  <td data-label="Ціна" className="px-4 py-3">{fmt(ad.price)} {ad.fiat}</td>
                  <td className="px-4 py-3"><div>{fmt(ad.amount, 6)} {ad.asset}</div><div className="text-xs text-muted">{fmt(ad.minLimit)} – {fmt(ad.maxLimit)} {ad.fiat}</div></td>
                  <td className="px-4 py-3">{ad.status === 'active' ? <span className="text-buy">Активне</span> : <span className="text-muted">Закрите</span>}</td>
                  <td className="px-4 py-3 text-right">{ad.status === 'active' && <Button variant="danger" onClick={() => setTarget(ad)}>Закрити</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <ConfirmDialog open={!!target} title="Закрити оголошення?" variant="danger" confirmLabel="Закрити" loading={close.isPending} onCancel={() => setTarget(null)} onConfirm={() => close.mutate(target.id)}>
        <p>Оголошення користувача {target?.username} зникне з ринку. Активні угоди за ним продовжаться.</p>
      </ConfirmDialog>
    </div>
  )
}
