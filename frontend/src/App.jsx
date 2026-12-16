import { Route, Routes } from 'react-router-dom'
import Layout from './shared/Layout'
import ProtectedRoute from './shared/ProtectedRoute'
import AuthPage from './features/auth/AuthPage'
import AdsPage from './features/ads/AdsPage'
import MyAdsPage from './features/ads/MyAdsPage'
import AdFormPage from './features/ads/AdFormPage'
import DealsPage from './features/deals/DealsPage'
import DealPage from './features/deals/DealPage'
import ProfilePage from './features/profile/ProfilePage'
import AdminLayout from './features/admin/AdminLayout'
import AdminOverview from './features/admin/AdminOverview'
import DisputesPage from './features/admin/DisputesPage'
import AdminDealsPage from './features/admin/AdminDealsPage'
import AdminAdsPage from './features/admin/AdminAdsPage'
import AdminUsersPage from './features/admin/AdminUsersPage'
import { Empty } from './shared/ui'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<AdsPage />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="register" element={<AuthPage mode="register" />} />

        <Route element={<ProtectedRoute />}>
          <Route path="profile" element={<ProfilePage />} />
          <Route path="deals/:id" element={<DealPage />} />
        </Route>

        <Route element={<ProtectedRoute role="user" />}>
          <Route path="my-ads" element={<MyAdsPage />} />
          <Route path="ads/new" element={<AdFormPage />} />
          <Route path="deals" element={<DealsPage />} />
        </Route>

        <Route element={<ProtectedRoute role="admin" />}>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="disputes" element={<DisputesPage />} />
            <Route path="deals" element={<AdminDealsPage />} />
            <Route path="ads" element={<AdminAdsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Empty title="Сторінку не знайдено">Перевірте адресу або поверніться на <a href="/" className="text-accent hover:underline">ринок</a>.</Empty>} />
      </Route>
    </Routes>
  )
}
