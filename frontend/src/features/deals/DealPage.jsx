import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { dealsApi } from '../../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../../shared/toast'
import Chat from './Chat'
import { Button, ConfirmDialog, Counter, ErrorNote, Loading, StatusMark, Textarea, fmt } from '../../shared/ui'

// Справжня послідовність етапів: доречно показати кроками
const STEPS = [{ label: 'Створено' }, { label: 'Оплачено' }, { label: 'Завершено' }]
const stepIndex = (s) => (s === 'released' ? 2 : s === 'paid' || s === 'disputed' ? 1 : 0)

function Stepper({ status }) {
  const current = stepIndex(status)
  return (
    <ol className="flex items-center gap-2 text-sm">
      {STEPS.map((s, i) => {
        const done = i < current || (i === current && status === 'released')
        const active = i === current && !done && status !== 'cancelled'
        const color = done ? 'bg-buy' : active ? (status === 'disputed' ? 'bg-sell' : 'bg-accent') : 'bg-line'
        return (
          <li key={s.label} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
            <span className={done || active ? 'text-ink' : 'text-muted'}>{s.label}</span>
            {i < STEPS.length - 1 && <span className={`mx-1 h-px w-6 ${i < current ? 'bg-buy' : 'bg-line'}`} />}
          </li>
        )
      })}
    </ol>
  )
}

function Countdown({ to }) {
  const [left, setLeft] = useState(() => new Date(to) - Date.now())
  useEffect(() => {
    const t = setInterval(() => setLeft(new Date(to) - Date.now()), 1000)
    return () => clearInterval(t)
  }, [to])
  const s = Math.max(0, Math.floor(left / 1000))
  return <span className={s < 120 ? 'font-semibold text-sell' : 'text-accent'}>{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</span>
}

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-2.5">
    <dt className="text-muted">{label}</dt>
    <dd className="text-right">{children}</dd>
  </div>
)

export default function DealPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [dialog, setDialog] = useState(null) // 'pay' | 'release' | 'cancel' | 'dispute'
  const [reason, setReason] = useState('')
  const { data: deal, isLoading, error } = useQuery({ queryKey: ['deal', id], queryFn: () => dealsApi.get(id), refetchInterval: 3000 })

  const act = useMutation({
    mutationFn: ({ action, body }) => dealsApi.act(id, action, body),
    onSuccess: (_, { action }) => {
      toast.success({ pay: 'Оплату позначено', release: 'Криптовалюту відпущено', cancel: 'Угоду скасовано', dispute: 'Спір відкрито' }[action])
      closeDialog()
      ;['deal', 'messages', 'deals'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
    },
    onError: (e) => { toast.error(e.message); closeDialog(); qc.invalidateQueries({ queryKey: ['deal', id] }) },
  })
  const closeDialog = () => { setDialog(null); setReason('') }

  if (isLoading) return <Loading />
  if (error) return (
    <div className="mx-auto max-w-md space-y-4 py-10 text-center">
      <ErrorNote error={error} />
      <Link to="/deals" className="text-sm text-accent hover:underline">До списку угод</Link>
    </div>
  )

  const isBuyer = deal.buyerId === user.id
  const isSeller = deal.sellerId === user.id
  const isAdmin = user.role === 'admin'
  const closed = ['released', 'cancelled'].includes(deal.status)
  const sum = `${fmt(deal.amountFiat)} ${deal.fiat}`
  const reasonValid = reason.trim().length >= 10
  const confirm = {
    pay: { title: 'Підтвердити оплату?', label: 'Так, я оплатив', variant: 'buy', text: `Натискайте лише після того, як переказали ${sum} продавцю. Хибне підтвердження може призвести до спору.` },
    release: { title: `Відпустити ${deal.asset}?`, label: 'Відпустити', variant: 'buy', text: `Переконайтеся, що ${sum} вже зараховано на ваш рахунок. Цю дію не можна скасувати.` },
    cancel: { title: 'Скасувати угоду?', label: 'Скасувати угоду', variant: 'danger', text: 'Не скасовуйте угоду, якщо вже переказали гроші. Скасування не можна відмінити.' },
    dispute: { title: 'Відкрити спір', label: 'Надіслати арбітру', variant: 'sell', text: 'Опишіть, що пішло не так. Арбітр вивчить чат і ухвалить рішення.' },
  }[dialog] ?? {}

  return (
    <div>
      <Link to={isAdmin ? '/admin' : '/deals'} className="text-sm text-muted transition hover:text-ink">← Назад</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-xl font-medium tracking-tight sm:text-2xl">
          {isBuyer ? 'Купівля' : isSeller ? 'Продаж' : 'Угода'} {fmt(deal.amountCrypto, 6)} {deal.asset}
        </h1>
        <Stepper status={deal.status} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_3fr]">
        <section className="space-y-4">
          <dl className="divide-y divide-line rounded-lg border border-line bg-surface px-4 text-sm">
            <Row label="Статус"><StatusMark status={deal.status} /></Row>
            {deal.status === 'created' && <Row label="Залишилось на оплату"><Countdown to={deal.expiresAt} /></Row>}
            <Row label={isSeller ? 'Ви отримаєте' : 'До сплати'}><span className="text-base font-semibold">{sum}</span></Row>
            <Row label="Ціна">{fmt(deal.price)} {deal.fiat}</Row>
            <Row label="Спосіб оплати">{deal.paymentMethod}</Row>
            <Row label="Покупець">{deal.buyerName}</Row>
            <Row label="Продавець">{deal.sellerName}</Row>
          </dl>

          {deal.dispute && (
            <div className="rounded-lg border border-sell/40 bg-sell/5 p-4 text-sm">
              <p className="font-medium text-sell">Спір</p>
              <p className="mt-1 break-words">{deal.dispute.reason}</p>
              {deal.dispute.resolvedAt && <p className="mt-3 text-muted">Рішення арбітра: {deal.dispute.resolution === 'release' ? 'на користь покупця' : 'на користь продавця'}. {deal.dispute.comment}</p>}
            </div>
          )}

          {isBuyer && deal.status === 'created' && (
            <>
              <p className="rounded-lg border border-line bg-surface p-4 text-sm text-muted">Попросіть у чаті реквізити продавця, перекажіть {sum} і натисніть «Я оплатив».</p>
              <div className="flex flex-wrap gap-3">
                <Button variant="buy" onClick={() => setDialog('pay')}>Я оплатив</Button>
                <Button variant="ghost" onClick={() => setDialog('cancel')}>Скасувати угоду</Button>
              </div>
            </>
          )}
          {isSeller && deal.status === 'created' && <p className="text-sm text-muted">Надішліть покупцеві реквізити в чаті та чекайте на оплату.</p>}
          {isBuyer && deal.status === 'paid' && <p className="text-sm text-muted">Продавець перевіряє зарахування грошей.</p>}
          {(isBuyer || isSeller) && deal.status === 'paid' && (
            <div className="flex flex-wrap gap-3">
              {isSeller && <Button variant="buy" onClick={() => setDialog('release')}>Відпустити {deal.asset}</Button>}
              <Button variant="danger" onClick={() => setDialog('dispute')}>Відкрити спір</Button>
            </div>
          )}
          {deal.status === 'cancelled' && <p className="text-sm text-muted">Угоду скасовано. Криптовалюту повернено в оголошення.</p>}
        </section>

        <Chat dealId={id} closed={closed} />
      </div>

      <ConfirmDialog
        open={!!dialog}
        title={confirm.title}
        confirmLabel={confirm.label}
        variant={confirm.variant}
        loading={act.isPending}
        confirmDisabled={dialog === 'dispute' && (!reasonValid || reason.length > 500)}
        onCancel={closeDialog}
        onConfirm={() => act.mutate({ action: dialog, body: dialog === 'dispute' ? { reason: reason.trim() } : undefined })}
      >
        <p>{confirm.text}</p>
        {dialog === 'dispute' && (
          <div className="space-y-1">
            <Textarea rows={4} maxLength={500} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Що сталося? Мінімум 10 символів" aria-label="Причина спору" />
            <div className="flex justify-between text-xs">
              <span className="text-sell">{reason && !reasonValid ? 'Опишіть детальніше' : ''}</span>
              <Counter value={reason} max={500} />
            </div>
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}
