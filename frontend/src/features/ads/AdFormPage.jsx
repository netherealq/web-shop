import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { adsApi } from '../../api/endpoints'
import { useToast } from '../../shared/toast'
import { ASSETS, FIATS, PAYMENTS, Button, Counter, ErrorNote, Field, Input, PageTitle, Select, Textarea, fmt } from '../../shared/ui'

const num = (label) => ({
  required: 'Обовʼязкове поле',
  valueAsNumber: true,
  validate: (v) => (Number.isFinite(v) && v > 0 ? v <= 1e9 || 'Занадто велике число' : `${label} має бути більшим за нуль`),
})

export default function AdFormPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [side, setSide] = useState('sell')
  const { register, handleSubmit, getValues, setError, watch, trigger, formState: { errors, isSubmitted } } = useForm({
    mode: 'onTouched',
    defaultValues: { asset: 'USDT', fiat: 'UAH', paymentMethods: [], terms: '' },
  })
  const create = useMutation({
    mutationFn: (body) => adsApi.create(body),
    onSuccess: () => {
      ['my-ads', 'ads', 'ads-summary'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
      toast.success('Оголошення опубліковано')
      navigate('/my-ads')
    },
  })

  const [asset, fiat, price, amount, terms, methods] = watch(['asset', 'fiat', 'price', 'amount', 'terms', 'paymentMethods'])
  const total = Number.isFinite(price) && Number.isFinite(amount) ? price * amount : null

  const onSubmit = (v) => {
    if (!v.paymentMethods.length) return setError('paymentMethods', { message: 'Оберіть хоча б один спосіб оплати' })
    create.mutate({ ...v, terms: v.terms.trim(), side })
  }
  const seg = (v, label, color) => (
    <button type="button" onClick={() => setSide(v)} aria-pressed={side === v} className={`flex-1 rounded-md px-4 py-2 text-sm font-medium transition ${side === v ? `${color} text-[#0c0c0c]` : 'text-muted hover:text-ink'}`}>{label}</button>
  )

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle>Нове оголошення</PageTitle>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
        <div className="flex gap-1 rounded-lg border border-line bg-surface p-1">
          {seg('sell', 'Хочу продати', 'bg-sell')}
          {seg('buy', 'Хочу купити', 'bg-buy')}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Криптовалюта"><Select {...register('asset')}>{ASSETS.map((a) => <option key={a}>{a}</option>)}</Select></Field>
          <Field label="Валюта"><Select {...register('fiat')}>{FIATS.map((a) => <option key={a}>{a}</option>)}</Select></Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label={`Ціна за 1 ${asset}, ${fiat}`} error={errors.price?.message}>
            <Input type="number" step="any" inputMode="decimal" aria-invalid={!!errors.price} {...register('price', { ...num('Ціна'), onChange: () => isSubmitted && trigger('maxLimit') })} />
          </Field>
          <Field label={`Кількість, ${asset}`} error={errors.amount?.message}>
            <Input type="number" step="any" inputMode="decimal" aria-invalid={!!errors.amount} {...register('amount', { ...num('Кількість'), onChange: () => isSubmitted && trigger('maxLimit') })} />
          </Field>
        </div>
        {total != null && total > 0 && (
          <p className="-mt-2 text-sm text-muted">Загальна вартість оголошення: <span className="text-ink">{fmt(total)} {fiat}</span></p>
        )}
        <div className="grid grid-cols-2 gap-4">
          <Field label={`Мін. сума угоди, ${fiat}`} error={errors.minLimit?.message}>
            <Input type="number" step="any" inputMode="decimal" aria-invalid={!!errors.minLimit} {...register('minLimit', { ...num('Ліміт'), onChange: () => isSubmitted && trigger('maxLimit') })} />
          </Field>
          <Field label={`Макс. сума угоди, ${fiat}`} error={errors.maxLimit?.message}>
            <Input
              type="number" step="any" inputMode="decimal" aria-invalid={!!errors.maxLimit}
              {...register('maxLimit', {
                ...num('Ліміт'),
                validate: (v) => {
                  if (!Number.isFinite(v) || v <= 0) return 'Ліміт має бути більшим за нуль'
                  if (v < getValues('minLimit')) return 'Не менше за мінімальну суму'
                  const t = getValues('price') * getValues('amount')
                  if (Number.isFinite(t) && v > t + 0.01) return `Не більше загальної вартості (${fmt(t)} ${getValues('fiat')})`
                  return true
                },
              })}
            />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm text-muted">Способи оплати</legend>
          <div className="flex flex-wrap gap-2">
            {PAYMENTS.map((p) => (
              <label key={p} className="cursor-pointer">
                <input type="checkbox" value={p} {...register('paymentMethods')} className="peer sr-only" />
                <span className="inline-block rounded-md border border-line px-3 py-1.5 text-sm transition hover:bg-raised peer-checked:border-accent peer-checked:text-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent">{p}</span>
              </label>
            ))}
          </div>
          {errors.paymentMethods && !methods.length && <p className="mt-1 text-xs text-sell">{errors.paymentMethods.message}</p>}
        </fieldset>
        <div>
          <div className="mb-1.5 flex justify-between text-sm text-muted"><label htmlFor="terms">Умови для контрагента (необовʼязково)</label><Counter value={terms || ''} max={200} /></div>
          <Textarea id="terms" rows={3} maxLength={200} placeholder="Наприклад: оплата лише з вашої картки" {...register('terms')} />
        </div>
        <ErrorNote error={create.error} />
        <div className="flex gap-3">
          <Button type="submit" loading={create.isPending}>Опублікувати</Button>
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Скасувати</Button>
        </div>
      </form>
    </div>
  )
}
