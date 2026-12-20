import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { Button, ErrorNote, Field, Input } from '../../shared/ui'
import { validatePassword, validateUsername } from '../../shared/validation'
import { LogoMark } from '../../shared/Logo'

const PERKS = [
  ['Угода під контролем', 'Таймер, статуси та чат на кожному кроці.'],
  ['Арбітраж', 'Якщо щось пішло не так, спір розбирає арбітр.'],
  ['Ваші умови', 'Самі обираєте ціну, ліміти та способи оплати.'],
]

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { user, login, register: signUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState(null)
  const [showPass, setShowPass] = useState(false)
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm({ mode: 'onTouched' })

  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />

  const onSubmit = async ({ username, password }) => {
    setError(null)
    try {
      const u = await (isRegister ? signUp : login)({ username: username.trim(), password })
      navigate(u.role === 'admin' ? '/admin' : location.state?.from || '/', { replace: true })
    } catch (e) {
      setError(e)
    }
  }

  return (
    <div className="mx-auto grid max-w-4xl items-center gap-12 pt-4 lg:grid-cols-[1fr_380px] lg:pt-10">
      <div className="hidden lg:block">
        <LogoMark size={44} />
        <h2 className="mt-6 font-display text-3xl leading-tight font-medium tracking-tight">Обмін криптовалюти напряму між людьми</h2>
        <ul className="mt-8 space-y-5">
          {PERKS.map(([t, d]) => (
            <li key={t} className="border-l-2 border-accent pl-4">
              <p className="font-medium">{t}</p>
              <p className="text-sm text-muted">{d}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-line bg-surface p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight">{isRegister ? 'Створити акаунт' : 'Вхід до Причалу'}</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <Field label="Ім'я користувача" error={errors.username?.message} hint={isRegister ? 'Латиниця, цифри та _, від 3 до 20 символів' : undefined}>
            <Input autoComplete="username" aria-invalid={!!errors.username} {...register('username', { validate: isRegister ? validateUsername : (v) => !!v.trim() || "Введіть ім'я користувача" })} />
          </Field>
          <Field label="Пароль" error={errors.password?.message} hint={isRegister ? 'Мінімум 8 символів, літери й цифри' : undefined}>
            <div className="relative">
              <Input type={showPass ? 'text' : 'password'} className="pr-16" autoComplete={isRegister ? 'new-password' : 'current-password'} aria-invalid={!!errors.password} {...register('password', { validate: isRegister ? validatePassword : (v) => !!v || 'Введіть пароль' })} />
              <button type="button" onClick={() => setShowPass((s) => !s)} className="absolute inset-y-0 right-0 px-3 text-xs text-muted hover:text-ink">{showPass ? 'Сховати' : 'Показати'}</button>
            </div>
          </Field>
          {isRegister && (
            <>
              <Field label="Повторіть пароль" error={errors.confirm?.message}>
                <Input type={showPass ? 'text' : 'password'} autoComplete="new-password" aria-invalid={!!errors.confirm} {...register('confirm', { validate: (v) => v === getValues('password') || 'Паролі не збігаються' })} />
              </Field>
              <div>
                <label className="flex items-start gap-2 text-sm text-muted">
                  <input type="checkbox" className="mt-0.5 accent-[#e0aa3e]" {...register('agree', { required: 'Потрібна ваша згода' })} />
                  <span>Розумію, що це навчальний проєкт, а дані в ньому тестові</span>
                </label>
                {errors.agree && <p className="mt-1 text-xs text-sell">{errors.agree.message}</p>}
              </div>
            </>
          )}
          <ErrorNote error={error} />
          <Button type="submit" loading={isSubmitting} className="w-full">{isRegister ? 'Зареєструватися' : 'Увійти'}</Button>
        </form>
        <p className="mt-5 text-sm text-muted">
          {isRegister ? 'Вже є акаунт? ' : 'Ще немає акаунта? '}
          <Link to={isRegister ? '/login' : '/register'} className="text-accent hover:underline">{isRegister ? 'Увійти' : 'Зареєструватися'}</Link>
        </p>
        {!isRegister && import.meta.env.VITE_USE_MOCKS !== 'false' && (
          <div className="mt-6 border-t border-line pt-4 text-xs text-muted">
            <p className="mb-1">Тестові акаунти:</p>
            <p>alice / alice12345 · bob / bob12345 · admin / admin12345</p>
          </div>
        )}
      </div>
    </div>
  )
}
