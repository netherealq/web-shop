import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { adsApi, authApi, dealsApi } from '../../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../../shared/toast'
import { validatePassword } from '../../shared/validation'
import { ACTIVE_DEAL_STATUSES } from '../../shared/constants'
import { Avatar, Button, ErrorNote, Field, Input, PageTitle, StatusMark, fmt, fmtDate, plural } from '../../shared/ui'

const Stat = ({ label, value, sub }) => (
  <div className="px-4 py-4">
    <p className="text-xs text-muted">{label}</p>
    <p className="mt-0.5 text-xl font-semibold">{value}</p>
    {sub && <p className="text-xs text-muted">{sub}</p>}
  </div>
)

function PasswordForm() {
  const toast = useToast()
  const [show, setShow] = useState(false)
  const { register, handleSubmit, getValues, reset, formState: { errors } } = useForm({ mode: 'onTouched' })
  const change = useMutation({
    mutationFn: ({ currentPassword, newPassword }) => authApi.changePassword({ currentPassword, newPassword }),
    onSuccess: () => { reset(); toast.success('Пароль змінено') },
  })
  const type = show ? 'text' : 'password'
  return (
    <form onSubmit={handleSubmit((v) => change.mutate(v))} className="space-y-4" noValidate>
      <Field label="Поточний пароль" error={errors.currentPassword?.message}>
        <Input type={type} autoComplete="current-password" aria-invalid={!!errors.currentPassword} {...register('currentPassword', { required: 'Введіть поточний пароль' })} />
      </Field>
      <Field label="Новий пароль" error={errors.newPassword?.message} hint="Мінімум 8 символів, літери й цифри">
        <Input type={type} autoComplete="new-password" aria-invalid={!!errors.newPassword} {...register('newPassword', {
          validate: (v) => {
            const r = validatePassword(v)
            if (r !== true) return r
            return v !== getValues('currentPassword') || 'Новий пароль має відрізнятися від поточного'
          },
        })} />
      </Field>
      <Field label="Повторіть новий пароль" error={errors.confirm?.message}>
        <Input type={type} autoComplete="new-password" aria-invalid={!!errors.confirm} {...register('confirm', { validate: (v) => v === getValues('newPassword') || 'Паролі не збігаються' })} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-muted">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-[#e0aa3e]" /> Показати паролі
      </label>
      <ErrorNote error={change.error} />
      <Button type="submit" loading={change.isPending}>Змінити пароль</Button>
    </form>
  )
}

export default function ProfilePage() {
  const { user } = useAuth()
  const isAdmin = user.role === 'admin'
  const { data: deals } = useQuery({ queryKey: ['deals'], queryFn: dealsApi.list, enabled: !isAdmin })
  const { data: ads } = useQuery({ queryKey: ['my-ads'], queryFn: adsApi.mine, enabled: !isAdmin })

  const active = deals?.filter((d) => ACTIVE_DEAL_STATUSES.includes(d.status)).length ?? 0
  const released = deals?.filter((d) => d.status === 'released') ?? []
  const volume = Object.entries(released.reduce((a, d) => ({ ...a, [d.fiat]: (a[d.fiat] || 0) + d.amountFiat }), {}))
  const activeAds = ads?.filter((a) => a.status === 'active').length ?? 0
  const memberSince = new Date(user.createdAt).toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' })

  return (
    <div className="space-y-8">
      <PageTitle>Особистий кабінет</PageTitle>

      <section className="flex flex-wrap items-center gap-5 rounded-xl border border-line bg-surface p-5 sm:p-6">
        <Avatar name={user.username} size={64} online />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-xl font-semibold">
            {user.username}
            {isAdmin && <span className="rounded border border-accent/60 px-2 py-0.5 text-xs font-medium text-accent">Адміністратор</span>}
          </p>
          <p className="mt-1 text-sm text-muted">З нами з {memberSince}</p>
        </div>
        <div className="flex w-full gap-8 text-sm sm:w-auto">
          <div><p className="text-muted">Угод усього</p><p className="text-lg font-semibold">{user.deals}</p></div>
          <div><p className="text-muted">Успішних</p><p className="text-lg font-semibold">{user.rate != null ? `${user.rate}%` : '—'}</p></div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        {!isAdmin && (
          <div className="space-y-8">
            <section>
              <h2 className="mb-3 font-medium">Моя активність</h2>
              <div className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-lg border border-line bg-surface">
                <Stat label="Активні угоди" value={active} />
                <Stat label="Активні оголошення" value={activeAds} />
                <Stat label="Завершено в обігу" value={volume.length ? volume.map(([f, v]) => `${fmt(v)} ${f}`).join(' · ') : '—'} />
              </div>
              <div className="mt-3 flex gap-4 text-sm">
                <Link to="/deals" className="text-accent hover:underline">Усі угоди</Link>
                <Link to="/my-ads" className="text-accent hover:underline">Мої оголошення</Link>
              </div>
            </section>

            <section>
              <h2 className="mb-3 font-medium">Останні угоди</h2>
              <div className="overflow-hidden rounded-lg border border-line bg-surface">
                {!deals ? <p className="px-4 py-8 text-center text-sm text-muted">Завантаження…</p> : !deals.length ? (
                  <p className="px-4 py-8 text-center text-sm text-muted">Угод ще не було. <Link to="/" className="text-accent hover:underline">Перейти на ринок</Link></p>
                ) : (
                  <ul className="divide-y divide-line">
                    {deals.slice(0, 5).map((d) => {
                      const isBuyer = d.buyerId === user.id
                      return (
                        <li key={d.id}>
                          <Link to={`/deals/${d.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm transition hover:bg-raised/30">
                            <span className={`font-medium ${isBuyer ? 'text-buy' : 'text-sell'}`}>{isBuyer ? 'Купівля' : 'Продаж'} {fmt(d.amountCrypto, 6)} {d.asset}</span>
                            <span className="text-muted">{fmt(d.amountFiat)} {d.fiat} · {fmtDate(d.createdAt)}</span>
                            <StatusMark status={d.status} />
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
              {deals?.length > 5 && <p className="mt-2 text-xs text-muted">Показано 5 з {deals.length} {plural(deals.length, ['угоди', 'угод', 'угод'])}</p>}
            </section>
          </div>
        )}

        <section className={isAdmin ? 'max-w-md' : ''}>
          <h2 className="mb-3 font-medium">Безпека</h2>
          <div className="rounded-lg border border-line bg-surface p-5">
            <p className="mb-4 text-sm text-muted">Змінити пароль входу</p>
            <PasswordForm />
          </div>
        </section>
      </div>
    </div>
  )
}
