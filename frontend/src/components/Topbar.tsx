import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, ChevronRight, Moon, Search, Sparkles, Sun } from 'lucide-react'
import { api } from '../lib/api'
import { useUI } from '../lib/store'
import type { AppNotification, InsightResult } from '../lib/types'
import { getTheme, toggleTheme, type Theme } from '../lib/theme'
import CommandBar from './CommandBar'

const PAGE_TITLES: [RegExp, string][] = [
  [/^\/$|^\/overview$/, 'Overview'],
  [/^\/projects\/\d+/, 'Projecto'],
  [/^\/projects$/, 'Projectos'],
  [/^\/tasks$/, 'Tarefas'],
  [/^\/workspace$/, 'Workspace completo'],
  [/^\/local$/, 'Projectos locais'],
  [/^\/explorer$/, 'Explorer'],
  [/^\/canvas$/, 'Canvas'],
  [/^\/insights$/, 'Insights'],
  [/^\/brain$/, 'Project Brain'],
  [/^\/knowledge$/, 'Conhecimento'],
  [/^\/automations$/, 'Automações'],
  [/^\/analytics$/, 'Analytics'],
  [/^\/settings$/, 'Definições'],
  [/^\/ai-providers$/, 'AI Providers'],
]

export default function Topbar() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  const ai = useUI((s) => s.aiStatus)
  const refreshAi = useUI((s) => s.refreshAiStatus)
  const openAi = useUI((s) => s.openAi)
  const dataRev = useUI((s) => s.dataRev)
  const [commandOpen, setCommandOpen] = useState(false)
  const [theme, setTheme] = useState<Theme>(() => getTheme())
  const [ins, setIns] = useState<InsightResult | null>(null)
  const [notifs, setNotifs] = useState<AppNotification[]>([])
  const [showNotif, setShowNotif] = useState(false)
  const bellRef = useRef<HTMLDivElement>(null)
  const pageTitle = PAGE_TITLES.find(([pattern]) => pattern.test(pathname))?.[1] || 'Overview'

  useEffect(() => {
    refreshAi()
    const timer = setInterval(refreshAi, 15000)
    return () => clearInterval(timer)
  }, [refreshAi])

  useEffect(() => {
    api.insights().then(setIns).catch(() => {})
  }, [dataRev])

  const loadNotifs = () => { api.notifications().then(setNotifs).catch(() => {}) }
  useEffect(() => {
    loadNotifs()
    const timer = setInterval(loadNotifs, 30000)
    return () => clearInterval(timer)
  }, [dataRev])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const sync = (e: Event) => {
      const detail = (e as CustomEvent<Theme>).detail
      setTheme(detail || getTheme())
    }
    window.addEventListener('omniview-theme', sync)
    return () => window.removeEventListener('omniview-theme', sync)
  }, [])

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setShowNotif(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const critical = ins?.findings.filter((f) => f.severity === 'critical').length ?? 0
  const total = ins?.findings.length ?? 0
  const unread = notifs.filter((n) => !n.read).length
  const badge = unread + critical

  const readOne = async (n: AppNotification) => {
    if (n.read) return
    setNotifs((list) => list.map((x) => (x.id === n.id ? { ...x, read: 1 } : x)))
    try { await api.readNotification(n.id) } catch { /* ignore */ }
  }
  const readAll = async () => {
    setNotifs((list) => list.map((x) => ({ ...x, read: 1 })))
    try { await api.readAllNotifications() } catch { /* ignore */ }
  }

  return (
    <header className="ov-topbar">
      <button
        type="button"
        className="ov-topbar-where"
        onClick={() => nav('/')}
        title="Ir para o Overview"
      >
        <span className="ov-label">My Workspace</span>
        <span className="ov-topbar-page">{pageTitle}</span>
      </button>

      <button
        type="button"
        className="ov-command-trigger"
        onClick={() => setCommandOpen(true)}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K"
      >
        <Search size={16} />
        <span className="ov-command-trigger-text">Perguntar ou dar uma ordem…</span>
        <span className="ov-kbd-group" aria-hidden="true"><kbd className="ov-kbd">Ctrl</kbd><kbd className="ov-kbd">K</kbd></span>
      </button>

      <div className="ov-topbar-actions">
        <button
          type="button"
          className="ov-ai-pill"
          onClick={() => openAi()}
          title={ai?.connected ? `IA online · ${ai.configured_model}` : ai?.error || 'IA offline'}
        >
          <span className={`ov-health-dot ${ai?.connected ? '' : 'is-warning'}`} />
          <span className="ov-ai-pill-text">{ai?.connected ? 'IA online' : 'IA offline'}</span>
        </button>
        <button
          type="button"
          className="ov-icon-btn ov-ai-mobile"
          onClick={() => openAi()}
          aria-label="Abrir assistente IA"
          title="Assistente IA"
        >
          <Sparkles size={17} />
        </button>
        <button
          type="button"
          className="ov-icon-btn"
          onClick={() => setTheme(toggleTheme())}
          aria-label={theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
          title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <div className="ov-notif-wrap" ref={bellRef}>
          <button
            type="button"
            className="ov-icon-btn"
            onClick={() => setShowNotif((v) => !v)}
            aria-label={`Notificações${badge ? ` (${badge} novas)` : ''}`}
            aria-expanded={showNotif}
            title="Notificações e alertas de IA"
          >
            <Bell size={17} />
            {badge > 0 && <span className="ov-bell-badge">{badge > 9 ? '9+' : badge}</span>}
          </button>
          {showNotif && (
            <div className="ov-notif-panel anim-in">
              <div className="ov-notif-head">
                <span className="ov-label">Notificações</span>
                {unread > 0 && <button type="button" className="ov-link-btn" onClick={readAll}>Marcar lidas</button>}
              </div>
              <div className="ov-notif-section">
                {notifs.length === 0 ? (
                  <p className="ov-notif-empty">Sem notificações de automações.</p>
                ) : notifs.slice(0, 8).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => readOne(n)}
                    title={n.read ? '' : 'Marcar como lida'}
                    className={`ov-notif-item ${n.read ? 'is-read' : ''}`}
                  >
                    <span className={`ov-health-dot ${n.severity === 'critical' ? 'is-critical' : n.severity === 'warning' ? 'is-warning' : ''}`} />
                    <span className="ov-notif-copy">
                      <span className="ov-notif-title">{n.title}</span>
                      <span className="ov-notif-message">{n.message}</span>
                      <time className="ov-notif-time" dateTime={n.created_at}>{new Date(n.created_at).toLocaleString('pt-PT')}</time>
                    </span>
                    {!n.read && <span className="ov-notif-unread" aria-label="Não lida" />}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="ov-notif-more"
                onClick={() => { setShowNotif(false); nav('/insights') }}
              >
                <span>Alertas de IA <span className="ov-mono">({total})</span></span>
                <ChevronRight size={13} />
              </button>
              <div className="ov-notif-section ov-notif-alerts">
                {!ins || ins.findings.length === 0 ? (
                  <p className="ov-notif-empty">Sem alertas. Os projectos estão em ordem.</p>
                ) : ins.findings.slice(0, 5).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="ov-notif-item"
                    onClick={() => { setShowNotif(false); nav('/insights') }}
                  >
                    <span className={`ov-health-dot ${f.severity === 'critical' ? 'is-critical' : f.severity === 'warning' ? 'is-warning' : ''}`} />
                    <span className="ov-notif-copy">
                      <span className="ov-notif-title">{f.title}</span>
                      <span className="ov-notif-message">{f.kind === 'fact' ? 'Facto' : f.kind === 'estimate' ? 'Estimativa' : 'Previsão'}</span>
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="ov-notif-more"
                onClick={() => { setShowNotif(false); nav('/automations') }}
              >
                <span>Automações</span>
                <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>

        <span className="ov-avatar" title="Perfil local" aria-label="Perfil local OM">OM</span>
      </div>

      <CommandBar open={commandOpen} onClose={() => setCommandOpen(false)} />
    </header>
  )
}
