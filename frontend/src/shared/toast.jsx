import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const ToastContext = createContext(null)
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((kind, text) => {
    const id = crypto.randomUUID()
    setItems((l) => [...l.slice(-3), { id, kind, text }])
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 4500)
  }, [])
  const api = useMemo(() => ({ success: (t) => push('success', t), error: (t) => push('error', t), info: (t) => push('info', t) }), [push])
  const tone = { success: 'border-buy/50', error: 'border-sell/60', info: 'border-line' }
  const dot = { success: 'bg-buy', error: 'bg-sell', info: 'bg-accent' }

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast-in pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg border bg-raised px-4 py-3 text-sm shadow-lg shadow-black/30 ${tone[t.kind]}`}>
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot[t.kind]}`} aria-hidden />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
