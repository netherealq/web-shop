import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { dealsApi } from '../../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../../shared/toast'
import { Button, Counter, Input, fmtTime } from '../../shared/ui'

const MAX = 500

export default function Chat({ dealId, closed }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [text, setText] = useState('')
  const listRef = useRef(null)
  const { data = [] } = useQuery({ queryKey: ['messages', dealId], queryFn: () => dealsApi.messages(dealId), refetchInterval: 3000 })
  const send = useMutation({
    mutationFn: (t) => dealsApi.send(dealId, t),
    onSuccess: () => { setText(''); qc.invalidateQueries({ queryKey: ['messages', dealId] }) },
    onError: (e) => toast.error(e.message),
  })

  useEffect(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight }, [data.length])

  const submit = (e) => {
    e.preventDefault()
    const t = text.trim()
    if (t && t.length <= MAX && !send.isPending) send.mutate(t)
  }

  return (
    <div className="flex h-[500px] flex-col rounded-lg border border-line bg-surface">
      <div className="border-b border-line px-4 py-3 text-sm font-medium">Чат угоди</div>
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {data.map((m) =>
          m.system ? (
            <p key={m.id} className="border-l-2 border-accent/60 pl-3 text-sm text-muted">{m.text}</p>
          ) : (
            <div key={m.id} className={`flex flex-col ${m.authorId === user.id ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm break-words ${m.authorId === user.id ? 'rounded-br-sm bg-accent/20' : 'rounded-bl-sm bg-raised'}`}>{m.text}</div>
              <span className="mt-1 text-xs text-muted">{m.authorName} · {fmtTime(m.createdAt)}</span>
            </div>
          ),
        )}
      </div>
      <form onSubmit={submit} className="space-y-1 border-t border-line p-3">
        <div className="flex gap-2">
          <Input aria-label="Повідомлення" value={text} maxLength={MAX} onChange={(e) => setText(e.target.value)} placeholder={closed ? 'Чат закрито' : 'Написати повідомлення'} disabled={closed} />
          <Button type="submit" loading={send.isPending} disabled={closed || !text.trim()}>Надіслати</Button>
        </div>
        {text.length > MAX - 100 && <div className="text-right"><Counter value={text} max={MAX} /></div>}
      </form>
    </div>
  )
}
