import { Fragment, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { adsApi, dealsApi } from '../../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../../shared/toast'
import { cleanAmountInput, parseAmount } from '../../shared/validation'
import { ASSETS, FIATS, PAYMENTS, Avatar, Button, Empty, ErrorNote, Input, Loading, Select, fmt, plural } from '../../shared/ui'

/* Зведення по парі: найкраща ціна купівлі, продажу та спред. Рахується з реальних оголошень. */
function Summary({ asset, fiat }) {
  const { data } = useQuery({ queryKey: ['ads-summary', asset, fiat], queryFn: () => adsApi.list({ asset, fiat }) })
  const sells = data?.filter((a) => a.side === 'sell').map((a) => a.price) ?? []
  const buys = data?.filter((a) => a.side === 'buy').map((a) => a.price) ?? []
  const bestBuy = sells.length ? Math.min(...sells) : null
  const bestSell = buys.length ? Math.max(...buys) : null
  const spread = bestBuy && bestSell ? ((bestBuy - bestSell) / bestSell) * 100 : null
  const online = data ? new Set(data.filter((a) => a.author.online).map((a) => a.userId)).size : 0

  const cell = (label, value, tone = '') => (
    <div className="px-4 py-3 sm:px-6">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-0.5 text-xl font-semibold ${tone}`}>{value}</p>
    </div>
  )
  return (
    <div className="rise grid grid-cols-2 divide-x divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface sm:grid-cols-4 sm:divide-y-0">
      {cell('Купити від', bestBuy ? `${fmt(bestBuy)} ${fiat}` : '—', 'text-buy')}
      {cell('Продати до', bestSell ? `${fmt(bestSell)} ${fiat}` : '—', 'text-sell')}
      {cell('Спред', spread != null ? `${fmt(spread, 2)}%` : '—')}
      <div className="px-4 py-3 sm:px-6">
        <p className="text-xs text-muted">Зараз у мережі</p>
        <p className="mt-0.5 flex items-center gap-2 text-xl font-semibold">
          <span className={`h-2 w-2 rounded-full bg-buy ${online ? 'live-dot' : ''}`} aria-hidden />
          {online} <span className="text-sm font-normal text-muted">{plural(online, ['продавець', 'продавці', 'продавців'])}</span>
        </p>
      </div>
    </div>
  )
}

function Tabs({ value, onChange }) {
  const tab = (v, label, color) => (
    <button
      role="tab"
      aria-selected={value === v}
      onClick={() => onChange(v)}
      className={`border-b-2 px-1 pb-2 text-base font-medium transition ${value === v ? `${color} border-current` : 'border-transparent text-muted hover:text-ink'}`}
    >
      {label}
    </button>
  )
  return <div role="tablist" className="flex gap-6">{tab('sell', 'Купити', 'text-buy')}{tab('buy', 'Продати', 'text-sell')}</div>
}

function TradePanel({ ad, userSide }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState(ad.paymentMethods[0])
  const [touched, setTouched] = useState(false)

  const stockFiat = Math.floor(ad.amount * ad.price * 100) / 100
  const max = Math.min(ad.maxLimit, stockFiat)
  const value = parseAmount(amount, 2)
  let error = null
  if (touched || amount) {
    if (!amount) error = 'Вкажіть суму'
    else if (Number.isNaN(value)) error = 'Лише цифри, до двох знаків після коми'
    else if (value < ad.minLimit) error = `Мінімальна сума — ${fmt(ad.minLimit)} ${ad.fiat}`
    else if (value > max) error = value > stockFiat ? `В автора лише ${fmt(stockFiat)} ${ad.fiat} у наявності` : `Максимальна сума — ${fmt(ad.maxLimit)} ${ad.fiat}`
  }
  const valid = amount && !Number.isNaN(value) && !error
  const crypto = valid ? Math.floor((value / ad.price) * 1e6) / 1e6 : 0

  const create = useMutation({
    mutationFn: () => dealsApi.create({ adId: ad.id, amountFiat: value, paymentMethod: method }),
    onSuccess: (deal) => { toast.success('Угоду створено. Домовтеся з контрагентом у чаті.'); navigate(`/deals/${deal.id}`) },
  })

  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (valid) create.mutate()
  }

  return (
    <form onSubmit={submit} className="space-y-4 bg-raised/40 px-4 py-5 sm:px-6" noValidate>
      {ad.terms && (
        <p className="border-l-2 border-accent pl-3 text-sm text-muted"><span className="text-ink">Умови автора:</span> {ad.terms}</p>
      )}
      <div className="flex flex-wrap items-start gap-4">
        <label className="w-full max-w-xs">
          <span className="mb-1.5 flex justify-between text-sm text-muted">
            <span>Сума, {ad.fiat}</span>
            <button type="button" className="text-accent hover:underline" onClick={() => { setAmount(String(max)); setTouched(true) }}>Максимум</button>
          </span>
          <Input autoFocus inputMode="decimal" aria-invalid={!!error} value={amount} onChange={(e) => setAmount(cleanAmountInput(e.target.value))} placeholder={`${fmt(ad.minLimit)} – ${fmt(ad.maxLimit)}`} />
          {error && <span className="mt-1 block text-xs text-sell">{error}</span>}
        </label>
        {ad.paymentMethods.length > 1 && (
          <label className="w-full max-w-[200px]">
            <span className="mb-1.5 block text-sm text-muted">Спосіб оплати</span>
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>{ad.paymentMethods.map((p) => <option key={p}>{p}</option>)}</Select>
          </label>
        )}
        <div className="pt-7 text-sm">
          <span className="text-muted">{userSide === 'buy' ? 'Ви отримаєте' : 'Ви віддасте'}: </span>
          <span className="font-semibold">{fmt(crypto, 6)} {ad.asset}</span>
        </div>
        <Button type="submit" variant={userSide === 'buy' ? 'buy' : 'sell'} loading={create.isPending} className="mt-7">
          {userSide === 'buy' ? 'Купити' : 'Продати'} {ad.asset}
        </Button>
      </div>
      <ErrorNote error={create.error} />
    </form>
  )
}

function AdRow({ ad, open, userSide, own, readOnly, onAction }) {
  const a = ad.author
  return (
    <>
      <tr className={`block py-2 transition sm:table-row sm:py-0 ${open ? 'bg-raised/30' : 'hover:bg-raised/20'}`}>
        <td className="block px-4 py-1.5 sm:table-cell sm:py-4">
          <div className="flex items-center gap-3">
            <Avatar name={ad.username} online={a.online} />
            <div>
              <p className="font-medium">{ad.username}</p>
              <p className="text-xs text-muted">{a.deals ? `${a.deals} ${plural(a.deals, ['угода', 'угоди', 'угод'])} · ${a.rate}%` : 'Новий користувач'}</p>
            </div>
          </div>
        </td>
        <td className="block px-4 py-1.5 sm:table-cell sm:py-4"><span className="text-base font-semibold">{fmt(ad.price)}</span> <span className="text-muted">{ad.fiat}</span></td>
        <td className="block px-4 py-1.5 sm:table-cell sm:py-4">
          <div>{fmt(ad.amount, 6)} {ad.asset}</div>
          <div className="text-xs text-muted">{fmt(ad.minLimit)} – {fmt(ad.maxLimit)} {ad.fiat}</div>
        </td>
        <td className="block px-4 py-1.5 sm:table-cell sm:py-4">
          <div className="flex flex-wrap gap-1.5">
            {ad.paymentMethods.map((p) => <span key={p} className="rounded border border-line px-2 py-0.5 text-xs text-muted">{p}</span>)}
          </div>
        </td>
        <td className="block px-4 py-1.5 sm:table-cell sm:py-4 sm:text-right">
          {own ? <span className="text-sm text-muted">Ваше</span> : readOnly ? null : (
            <Button variant={userSide === 'buy' ? 'buy' : 'sell'} onClick={onAction}>
              {open ? 'Згорнути' : userSide === 'buy' ? 'Купити' : 'Продати'}
            </Button>
          )}
        </td>
      </tr>
      {open && <tr className="block sm:table-row"><td colSpan={5} className="block p-0 sm:table-cell"><TradePanel ad={ad} userSide={userSide} /></td></tr>}
    </>
  )
}

export default function AdsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [side, setSide] = useState('sell')
  const [filters, setFilters] = useState({ asset: 'USDT', fiat: 'UAH', payment: '', amount: '' })
  const [openId, setOpenId] = useState(null)
  const set = (k) => (e) => { setOpenId(null); setFilters((f) => ({ ...f, [k]: k === 'amount' ? cleanAmountInput(e.target.value) : e.target.value })) }
  const userSide = side === 'sell' ? 'buy' : 'sell'

  const { data, isLoading, error } = useQuery({
    queryKey: ['ads', side, filters],
    queryFn: () => adsApi.list({ side, ...filters }),
  })

  const onAction = (ad) => {
    if (!user) return navigate('/login', { state: { from: '/' } })
    if (user.role === 'admin') return
    setOpenId(openId === ad.id ? null : ad.id)
  }

  return (
    <div className="space-y-6">
      <Summary asset={filters.asset} fiat={filters.fiat} />
      <Tabs value={side} onChange={(v) => { setSide(v); setOpenId(null) }} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Select aria-label="Криптовалюта" value={filters.asset} onChange={set('asset')}>{ASSETS.map((a) => <option key={a}>{a}</option>)}</Select>
        <Select aria-label="Валюта" value={filters.fiat} onChange={set('fiat')}>{FIATS.map((a) => <option key={a}>{a}</option>)}</Select>
        <Select aria-label="Спосіб оплати" value={filters.payment} onChange={set('payment')}>
          <option value="">Будь-який спосіб оплати</option>
          {PAYMENTS.map((a) => <option key={a}>{a}</option>)}
        </Select>
        <Input aria-label="Сума" inputMode="decimal" placeholder={`Сума в ${filters.fiat}`} value={filters.amount} onChange={set('amount')} />
      </div>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        {isLoading ? <Loading /> : error ? <div className="p-4"><ErrorNote error={error} /></div> : !data.length ? (
          <Empty title="Немає оголошень за цими фільтрами" action={user && user.role !== 'admin' && <Button onClick={() => navigate('/ads/new')}>Створити оголошення</Button>}>
            Змініть валюту, спосіб оплати або суму. Або розмістіть власну пропозицію.
          </Empty>
        ) : (
          <table className="block w-full text-left text-sm sm:table sm:min-w-[760px]">
            <thead className="hidden text-muted sm:table-header-group">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-normal">Автор</th>
                <th className="px-4 py-3 font-normal">Ціна</th>
                <th className="px-4 py-3 font-normal">Доступно та ліміти</th>
                <th className="px-4 py-3 font-normal">Оплата</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="block divide-y divide-line sm:table-row-group">
              {data.map((ad) => (
                <Fragment key={ad.id}>
                  <AdRow ad={ad} open={openId === ad.id} userSide={userSide} own={ad.userId === user?.id} readOnly={user?.role === 'admin'} onAction={() => onAction(ad)} />
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
