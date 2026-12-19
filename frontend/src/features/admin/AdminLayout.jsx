import { NavLink, Outlet } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '../../api/endpoints'
import { PageTitle } from '../../shared/ui'

const tab = ({ isActive }) =>
  `flex items-center gap-2 border-b-2 pb-2 text-sm font-medium whitespace-nowrap transition ${isActive ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`

export default function AdminLayout() {
  const { data } = useQuery({ queryKey: ['disputes'], queryFn: adminApi.disputes, refetchInterval: 10000 })
  const open = data?.filter((d) => d.status === 'disputed').length
  return (
    <div className="space-y-6">
      <PageTitle>Адмін-панель</PageTitle>
      <nav className="flex gap-6 overflow-x-auto border-b border-line" aria-label="Розділи адмін-панелі">
        <NavLink to="/admin" end className={tab}>Огляд</NavLink>
        <NavLink to="/admin/disputes" className={tab}>Спори {open ? <span className="rounded-full bg-sell px-1.5 text-xs font-semibold text-[#210806]">{open}</span> : null}</NavLink>
        <NavLink to="/admin/deals" className={tab}>Угоди</NavLink>
        <NavLink to="/admin/ads" className={tab}>Оголошення</NavLink>
        <NavLink to="/admin/users" className={tab}>Користувачі</NavLink>
      </nav>
      <Outlet />
    </div>
  )
}
