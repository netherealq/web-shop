import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error) { console.error(error) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-lg font-semibold">Щось пішло не так</p>
        <p className="mt-2 text-sm text-muted">Сталася неочікувана помилка. Оновіть сторінку, і якщо проблема лишилась, повідомте команду.</p>
        <button onClick={() => location.reload()} className="mt-6 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:brightness-110">Оновити сторінку</button>
      </div>
    )
  }
}
