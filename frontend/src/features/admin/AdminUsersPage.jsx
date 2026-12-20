import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '../../api/endpoints'
import { useToast } from '../../shared/toast'
import { Avatar, Button, ConfirmDialog, Counter, Empty, ErrorNote, Input, Loading, Select, Textarea, fmtDate } from '../../shared/ui'

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

export default function AdminUsersPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [blockTarget, setBlockTarget] = useState(null)
  const [unblockTarget, setUnblockTarget] = useState(null)
  const [reason, setReason] = useState('')
  const q = useDebounced(search.trim())
  const { data, isLoading, error } = useQuery({ queryKey: ['admin-users', q, status], queryFn: () => adminApi.users({ search: q, status }) })

  const done = (msg) => () => {
    setBlockTarget(null); setUnblockTarget(null); setReason('')
    toast.success(msg)
    ;['admin-users', 'admin-stats', 'admin-ads', 'ads', 'ads-summary'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
  }
  const fail = (e) => { setBlockTarget(null); setUnblockTarget(null); toast.error(e.message) }
  const block = useMutation({ mutationFn: () => adminApi.blockUser(blockTarget.id, reason.trim()), onSuccess: done('Користувача заблоковано, його оголошення закрито'), onError: fail })
  const unblock = useMutation({ mutationFn: () => adminApi.unblockUser(unblockTarget.id), onSuccess: done('Користувача розблоковано'), onError: fail })
  const reasonValid = reason.trim().length >= 5

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <Input aria-label="Пошук користувача" placeholder="Пошук за іменем" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select aria-label="Статус" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Усі</option>
          <option value="active">Активні</option>
          <option value="blocked">Заблоковані</option>
        </Select>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        {isLoading ? <Loading /> : error ? <div className="p-4"><ErrorNote error={error} /></div> : !data.length ? <Empty title="Користувачів не знайдено" /> : (
          <table className="stack-table w-full min-w-[820px] text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3 font-normal">Користувач</th>
                <th className="px-4 py-3 font-normal">Реєстрація</th>
                <th className="px-4 py-3 font-normal">Угоди</th>
                <th className="px-4 py-3 font-normal">Оголошення</th>
                <th className="px-4 py-3 font-normal">Статус</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((u) => (
                <tr key={u.id} className="transition hover:bg-raised/20">
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-3">
                      <Avatar name={u.username} size={32} online={u.blocked ? false : u.online} />
                      <span>
                        <span className="font-medium">{u.username}</span>
                        {u.role === 'admin' && <span className="ml-2 rounded border border-accent/60 px-1.5 text-xs text-accent">адмін</span>}
                      </span>
                    </span>
                  </td>
                  <td data-label="Реєстрація" className="px-4 py-3 text-muted">{fmtDate(u.createdAt)}</td>
                  <td data-label="Угоди" className="px-4 py-3">{u.deals}{u.rate != null && <span className="text-muted"> · {u.rate}%</span>}</td>
                  <td data-label="Оголошення" className="px-4 py-3">{u.activeAds}</td>
                  <td className="px-4 py-3">
                    {u.blocked ? <span className="text-sell" title={u.blockReason}>Заблокований</span> : <span className="text-buy">Активний</span>}
                    {u.blocked && <p className="max-w-[220px] text-xs break-words text-muted">{u.blockReason}</p>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== 'admin' && (u.blocked
                      ? <Button variant="ghost" onClick={() => setUnblockTarget(u)}>Розблокувати</Button>
                      : <Button variant="danger" onClick={() => setBlockTarget(u)}>Заблокувати</Button>)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog open={!!blockTarget} title={`Заблокувати ${blockTarget?.username}?`} variant="danger" confirmLabel="Заблокувати" loading={block.isPending} confirmDisabled={!reasonValid} onCancel={() => { setBlockTarget(null); setReason('') }} onConfirm={() => block.mutate()}>
        <p>Користувач не зможе увійти, а всі його активні оголошення буде закрито. Уже відкриті угоди залишаться.</p>
        <div className="space-y-1">
          <Textarea rows={3} maxLength={200} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Причина (від 5 символів). Її побачить користувач" aria-label="Причина блокування" />
          <div className="text-right"><Counter value={reason} max={200} /></div>
        </div>
      </ConfirmDialog>
      <ConfirmDialog open={!!unblockTarget} title={`Розблокувати ${unblockTarget?.username}?`} confirmLabel="Розблокувати" loading={unblock.isPending} onCancel={() => setUnblockTarget(null)} onConfirm={() => unblock.mutate()}>
        <p>Користувач знову зможе входити та створювати оголошення. Закриті оголошення потрібно буде відкрити вручну.</p>
      </ConfirmDialog>
    </div>
  )
}
