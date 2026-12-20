import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { adsApi } from '../../api/endpoints'
import { useToast } from '../../shared/toast'
import { Button, ConfirmDialog, Empty, ErrorNote, Loading, PageTitle, fmt } from '../../shared/ui'

export default function MyAdsPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const [toDelete, setToDelete] = useState(null)
  const { data, isLoading, error } = useQuery({ queryKey: ['my-ads'], queryFn: adsApi.mine })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['my-ads'] }); qc.invalidateQueries({ queryKey: ['ads'] }); qc.invalidateQueries({ queryKey: ['ads-summary'] }) }
  const toggle = useMutation({
    mutationFn: ({ id, status }) => adsApi.setStatus(id, status),
    onSuccess: (ad) => { refresh(); toast.success(ad.status === 'active' ? 'Оголошення знову активне' : 'Оголошення закрито') },
    onError: (e) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (id) => adsApi.remove(id),
    onSuccess: () => { refresh(); setToDelete(null); toast.success('Оголошення видалено') },
    onError: (e) => { setToDelete(null); toast.error(e.message) },
  })

  return (
    <div>
      <PageTitle aside={<Link to="/ads/new" className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition hover:brightness-110">Нове оголошення</Link>}>
        Мої оголошення
      </PageTitle>
      <div className="mt-6 overflow-x-auto rounded-lg border border-line bg-surface">
        {isLoading ? <Loading /> : error ? <div className="p-4"><ErrorNote error={error} /></div> : !data.length ? (
          <Empty title="Оголошень ще немає" action={<Link to="/ads/new" className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink">Створити перше</Link>}>
            Розмістіть пропозицію, і її побачать на ринку.
          </Empty>
        ) : (
          <table className="stack-table w-full min-w-[680px] text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-normal">Тип</th>
                <th className="px-4 py-3 font-normal">Ціна</th>
                <th className="px-4 py-3 font-normal">Залишок</th>
                <th className="px-4 py-3 font-normal">Ліміти</th>
                <th className="px-4 py-3 font-normal">Статус</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((ad) => (
                <tr key={ad.id} className="transition hover:bg-raised/20">
                  <td className={`px-4 py-4 font-medium ${ad.side === 'sell' ? 'text-sell' : 'text-buy'}`}>{ad.side === 'sell' ? 'Продаж' : 'Купівля'} {ad.asset}</td>
                  <td data-label="Ціна" className="px-4 py-4">{fmt(ad.price)} {ad.fiat}</td>
                  <td data-label="Залишок" className="px-4 py-4">{fmt(ad.amount, 6)} {ad.asset}</td>
                  <td data-label="Ліміти" className="px-4 py-4 text-muted">{fmt(ad.minLimit)} – {fmt(ad.maxLimit)} {ad.fiat}</td>
                  <td className="px-4 py-4">{ad.status === 'active' ? <span className="text-buy">Активне</span> : <span className="text-muted">Закрите</span>}</td>
                  <td className="space-x-2 px-4 py-4 text-right whitespace-nowrap">
                    <Button variant="ghost" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: ad.id, status: ad.status === 'active' ? 'closed' : 'active' })}>
                      {ad.status === 'active' ? 'Закрити' : 'Відкрити'}
                    </Button>
                    <Button variant="danger" onClick={() => setToDelete(ad)}>Видалити</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <ConfirmDialog
        open={!!toDelete}
        title="Видалити оголошення?"
        variant="danger"
        confirmLabel="Видалити"
        loading={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => remove.mutate(toDelete.id)}
      >
        <p>Оголошення зникне з ринку без можливості відновлення. Активні угоди за ним блокують видалення.</p>
      </ConfirmDialog>
    </div>
  )
}
