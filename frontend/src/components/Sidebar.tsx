import { Link, useLocation } from 'react-router-dom'
import {
  BarChart3, BookOpen, Brain, ChevronRight, Compass, Cpu, FolderKanban, FolderOpen,
  LayoutDashboard, ListChecks, PenTool, Settings as SettingsIcon, Sparkles, Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useUI } from '../lib/store'

interface NavChild {
  to: string
  label: string
  icon: LucideIcon
}

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  children?: NavChild[]
}

const NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  {
    to: '/projects',
    label: 'Projectos',
    icon: FolderKanban,
    children: [
      { to: '/projects', label: 'Todos os projectos', icon: FolderKanban },
      { to: '/tasks', label: 'Tarefas', icon: ListChecks },
      { to: '/workspace', label: 'Workspace completo', icon: LayoutDashboard },
      { to: '/local', label: 'Projectos locais', icon: FolderOpen },
      { to: '/explorer', label: 'Explorer', icon: Compass },
    ],
  },
  { to: '/canvas', label: 'Canvas', icon: PenTool },
  {
    to: '/insights',
    label: 'Inteligência',
    icon: Sparkles,
    children: [
      { to: '/insights', label: 'Insights', icon: Sparkles },
      { to: '/brain', label: 'Project Brain', icon: Brain },
      { to: '/knowledge', label: 'Conhecimento', icon: BookOpen },
      { to: '/automations', label: 'Automações', icon: Zap },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    to: '/settings',
    label: 'Definições',
    icon: SettingsIcon,
    children: [
      { to: '/settings', label: 'Definições', icon: SettingsIcon },
      { to: '/ai-providers', label: 'AI Providers', icon: Cpu },
    ],
  },
]

function isActivePath(pathname: string, item: NavItem): boolean {
  if (item.to === '/') return pathname === '/' || pathname === '/overview'
  if (pathname === item.to || pathname.startsWith(`${item.to}/`)) return true
  return !!item.children?.some((child) => pathname === child.to || pathname.startsWith(`${child.to}/`))
}

export default function Sidebar() {
  const { pathname } = useLocation()
  const ai = useUI((s) => s.aiStatus)
  const openAi = useUI((s) => s.openAi)

  return (
    <aside className="ov-rail" aria-label="Navegação principal">
      <Link to="/" className="ov-logo" aria-label="OMNIVIEW — Overview" title="OMNIVIEW">
        <span className="ov-logo-mark">O</span>
        <span className="ov-logo-dot" />
      </Link>

      <nav className="ov-nav" aria-label="Secções">
        {NAV.map((item) => {
          const active = isActivePath(pathname, item)
          const Icon = item.icon
          return (
            <div key={item.to} className="ov-nav-item">
              <Link
                to={item.to}
                className={`ov-nav-link ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                title={item.label}
              >
                <Icon size={20} strokeWidth={1.7} />
                <span className="ov-nav-label">{item.label}</span>
                {item.children && <ChevronRight size={9} className="ov-nav-caret" aria-hidden="true" />}
              </Link>
              {item.children && (
                <div className="ov-nav-sub" role="group" aria-label={`${item.label} — sub-menu`}>
                  <div className="ov-nav-sub-title">{item.label}</div>
                  {item.children.map((child) => {
                    const childActive = pathname === child.to || pathname.startsWith(`${child.to}/`)
                    const ChildIcon = child.icon
                    return (
                      <Link
                        key={child.to}
                        to={child.to}
                        className={`ov-nav-sub-link ${childActive ? 'is-active' : ''}`}
                        aria-current={childActive ? 'page' : undefined}
                      >
                        <ChildIcon size={14} />
                        <span>{child.label}</span>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div className="ov-rail-foot">
        <button
          type="button"
          className="ov-rail-ai"
          onClick={() => openAi()}
          title={ai?.connected ? 'Assistente IA online' : 'Abrir assistente IA'}
          aria-label="Abrir assistente IA"
        >
          <Sparkles size={16} />
          <span className={`ov-health-dot ${ai?.connected ? '' : 'is-warning'}`} />
          <span className="ov-rail-ai-label">IA</span>
        </button>
      </div>
    </aside>
  )
}
