import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../api/endpoints'
import { useToast } from '../../shared/toast'
import Chat from '../deals/Chat'
import { Button, ConfirmDialog, Counter, Empty, ErrorNote, Loading, StatusMark, Textarea, fmt, fmtDate } from '../../shared/ui'

function Resolve({ deal }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [resolution, setResolution] = useState('release')
  const [comment, setComment] = useState('')
  const [confirm, setConfirm] = useState(false)
  const valid = comment.trim().length >= 5
  const resolve = useMutation({
    mutationFn: () => adminApi.resolve(deal.id, { resolution, comment: comment.trim() }),
    onSuccess: () => {
      setConfirm(false)
      toast.success('Рішення ухвалено')
      ;['disputes', 'messages'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
    },
    onError: (e) => { setConfirm(false); toast.error(e.message) },
  })
  const opt = (v, label) => (
    <label className="flex cursor-pointer items-start gap-2 text-sm">
      <input type="radio" name={`res-${deal.id}`} checked={resolution === v} onChange={() => setResolution(v)} className="mt-1 accent-[#e0aa3e]" />
      <span>{label}</span>
    </label>
  )
  const text = resolution === 'release' ? `Відпустити ${deal.asset} покупцю ${deal.buyerName}` : `Повернути ${deal.asset} продавцю ${deal.sellerName}`
  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface p-4">
      <p className="font-medium">Рішення</p>
      {opt('release', `Відпустити ${deal.asset} покупцю ${deal.buyerName}`)}
      {opt('cancel', `Повернути ${deal.asset} продавцю ${deal.sellerName}`)}
      <div className="space-y-1">
        <Textarea rows={2} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Коментар для сторін (мінімум 5 символів)" aria-label="Коментар арбітра" />
        <div className="text-right"><Counter value={comment} max={500} /></div>
      </div>
      <Button disabled={!valid} onClick={() => setConfirm(true)}>Ухвалити рішення</Button>
      <ConfirmDialog open={confirm} title="Ухвалити рішення?" confirmLabel="Ухвалити" loading={resolve.isPending} onCancel={() => setConfirm(false)} onConfirm={() => resolve.mutate()}>
        <p>{text}. Рішення остаточне, його не можна змінити.</p>
      </ConfirmDialog>
    </div>
  )
}

export default function DisputesPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['disputes'], queryFn: adminApi.disputes, refetchInterval: 8000 })
  const [selectedId, setSelectedId] = useState(null)
  const selected = data?.find((d) => d.id === selectedId) ?? data?.[0]

  return (
    <div>
      {isLoading ? <Loading /> : error ? <ErrorNote error={error} /> : !data.length ? (
        <Empty title="Спорів немає">Коли користувачі відкриють спір, він зʼявиться тут.</Empty>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
          <ul className="divide-y divide-line self-start overflow-hidden rounded-lg border border-line bg-surface">
            {data.map((d) => (
              <li key={d.id}>
                <button onClick={() => setSelectedId(d.id)} className={`w-full px-4 py-3 text-left transition hover:bg-raised/50 ${selected?.id === d.id ? 'bg-raised/60' : ''}`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">{fmt(d.amountCrypto, 6)} {d.asset} · {fmt(d.amountFiat)} {d.fiat}</span>
                    <StatusMark status={d.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted">{d.buyerName} і {d.sellerName}, відкрито {fmtDate(d.dispute.openedAt)}</p>
                </button>
              </li>
            ))}
          </ul>
          {selected && (
            <section key={selected.id} className="space-y-4">
              <div className="rounded-lg border border-sell/40 bg-sell/5 p-4 text-sm">
                <p className="font-medium text-sell">Причина спору</p>
                <p className="mt-1 break-words">{selected.dispute.reason}</p>
              </div>
              {selected.status === 'disputed' ? <Resolve deal={selected} /> : (
                <p className="text-sm text-muted">Вирішено: {selected.dispute.resolution === 'release' ? 'на користь покупця' : 'на користь продавця'}. {selected.dispute.comment}</p>
              )}
              <Chat dealId={selected.id} closed={selected.status !== 'disputed'} />
            </section>
          )}
        </div>
      )}
    </div>
  )
}
