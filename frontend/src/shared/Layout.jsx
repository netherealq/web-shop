import { NavLink, Outlet, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../features/auth/AuthContext'
import { adminApi, dealsApi } from '../api/endpoints'
import { ACTIVE_DEAL_STATUSES } from './constants'
import Logo from './Logo'
import { Avatar } from './ui'

const link = ({ isActive }) =>
  `flex items-center gap-2 border-b-2 py-4 text-sm whitespace-nowrap transition ${isActive ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`

function Count({ n }) {
  if (!n) return null
  return <span className="rounded-full bg-accent px-1.5 text-xs font-semibold text-accent-ink">{n}</span>
}

export default function Layout() {
  const { user, logout } = useAuth()
  const isAdmin = user?.role === 'admin'
  const { data: deals } = useQuery({ queryKey: ['deals'], queryFn: dealsApi.list, enabled: !!user && !isAdmin, refetchInterval: 10000 })
  const { data: disputes } = useQuery({ queryKey: ['disputes'], queryFn: adminApi.disputes, enabled: isAdmin, refetchInterval: 10000 })
  const activeDeals = deals?.filter((d) => ACTIVE_DEAL_STATUSES.includes(d.status)).length
  const openDisputes = disputes?.filter((d) => d.status === 'disputed').length

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 sm:flex-nowrap sm:justify-start">
          <Link to="/" className="py-3" aria-label="Причал — на головну"><Logo /></Link>
          <nav className="order-last flex w-full gap-5 overflow-x-auto border-t border-line sm:order-none sm:w-auto sm:flex-1 sm:border-t-0">
            <NavLink to="/" end className={link}>Ринок</NavLink>
            {user && !isAdmin && <NavLink to="/my-ads" className={link}>Мої оголошення</NavLink>}
            {user && !isAdmin && <NavLink to="/deals" className={link}>Угоди <Count n={activeDeals} /></NavLink>}
            {user && <NavLink to="/profile" className={link}>Кабінет</NavLink>}
            {isAdmin && <NavLink to="/admin" className={link}>Адмін-панель <Count n={openDisputes} /></NavLink>}
          </nav>
          {user ? (
            <div className="flex items-center gap-3 text-sm">
              <Link to="/profile" className="hidden items-center gap-2 sm:flex" title="Особистий кабінет"><Avatar name={user.username} size={28} /><span className="text-muted transition hover:text-ink">{user.username}</span></Link>
              <button onClick={logout} className="rounded-md border border-line px-3 py-1.5 transition hover:bg-raised">Вийти</button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm">
              <Link to="/login" className="rounded-md px-3 py-1.5 text-muted transition hover:text-ink">Увійти</Link>
              <Link to="/register" className="rounded-md bg-accent px-3 py-1.5 font-medium text-accent-ink transition hover:brightness-110">Реєстрація</Link>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-line py-6 text-center text-xs text-muted">
        Причал — навчальний проєкт. Це не фінансова послуга, усі дані тестові.
      </footer>
    </div>
  )
}
