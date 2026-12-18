import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle, ArrowRight, BookOpen, Brain, Command, FileText, FolderKanban, Loader2,
  Moon, Plus, Search, Settings, Sparkles, Sun, ListChecks, PenTool,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { api } from '../lib/api'
import { buildAgents, findAgentByName, formatRelative, projectCode } from '../lib/projectIntel'
import type { ProjectAgent } from '../lib/projectIntel'
import { useUI } from '../lib/store'
import { getTheme, toggleTheme } from '../lib/theme'
import type { InsightResult, LocalDashboardData, Project } from '../lib/types'

interface Props {
  open: boolean
  onClose: () => void
}

interface Item {
  id: string
  group: string
  title: string
  subtitle?: string
  icon: LucideIcon
  run: () => void | Promise<void>
  badge?: string
}

interface SearchResults {
  projects: { id: number; name: string; status: string }[]
  tasks: { id: number; title: string; status: string; project_id: number }[]
  notes: { id: number; title: string; kind: string }[]
}

interface Catalog {
  projects: Project[]
  insights: InsightResult | null
  local: LocalDashboardData | null
}

function stripArticle(value: string): string {
  return value.replace(/^(?:o|a|os|as|the)\s+/i, '').trim()
}

function planPrompt(agent: ProjectAgent): string {
  return `Cria um plano de próximos passos para o projecto "${agent.name}" com base nos dados reais: ${agent.doneTasks}/${agent.totalTasks} tarefas concluídas, risco ${agent.stats.risk}, qualidade ${agent.stats.quality}, nível ${agent.level}. Diz o que fazer primeiro e porquê.`
}

export default function CommandBar({ open, onClose }: Props) {
  const nav = useNavigate()
  const openAi = useUI((s) => s.openAi)
  const notify = useUI((s) => s.notify)
  const bumpData = useUI((s) => s.bumpData)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [catalog, setCatalog] = useState<Catalog>({ projects: [], insights: null, local: null })
  const [results, setResults] = useState<SearchResults | null>(null)
  const [loading, setLoading] = useState(false)

  const agents = useMemo(
    () => buildAgents(catalog.projects, null, catalog.insights, catalog.local),
    [catalog],
  )

  // Load the real catalog each time the palette opens.
  useEffect(() => {
    if (!open) return
    let alive = true
    setQuery('')
    setResults(null)
    setActive(0)
    setLoading(true)
    Promise.allSettled([api.projects(), api.insights(), api.localDashboard(30)])
      .then(([projects, insights, local]) => {
        if (!alive) return
        setCatalog({
          projects: projects.status === 'fulfilled' ? projects.value : [],
          insights: insights.status === 'fulfilled' ? insights.value : null,
          local: local.status === 'fulfilled' ? local.value : null,
        })
      })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [open])

  // Focus, focus trap, restore and body scroll lock while the palette is open.
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30)
    const focusables = () => Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('input, button:not([disabled]), [tabindex]:not([tabindex="-1"])') || [],
    ).filter((el) => el.offsetParent !== null)
    const onTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const nodes = focusables()
      if (nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onTab)
    return () => {
      document.body.style.overflow = previousOverflow
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onTab)
      previous?.focus?.()
    }
  }, [open])

  // Debounced global search.
  useEffect(() => {
    if (!open || query.trim().length < 2) { setResults(null); return }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (data) setResults(data as SearchResults) })
        .catch(() => { /* aborted or offline */ })
    }, 180)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [open, query])

  const items = useMemo<Item[]>(() => {
    const list: Item[] = []
    const add = (item: Item) => {
      if (!list.some((x) => x.id === item.id)) list.push(item)
    }
    const selectProject = (agent: ProjectAgent) => nav(`/?project=${agent.id}`)
    const openProject = (agent: ProjectAgent) => nav(`/projects/${agent.id}`)
    const askPlan = (agent: ProjectAgent) => openAi(planPrompt(agent), agent.id)
    const analyze = async (agent: ProjectAgent) => {
      if (!agent.localId) {
        openAi(`Analisa o projecto "${agent.name}" e diz o que está em risco.`, agent.id)
        return
      }
      try {
        const res = await api.analyzeLocal(agent.localId)
        notify('A analisar…', `${agent.name}: análise iniciada (${res.analysis?.status || 'pending'}).`, 'info')
        bumpData()
        selectProject(agent)
      } catch (e) {
        notify('Não foi possível analisar', (e as Error).message, 'error')
      }
    }

    const normalized = query
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()

    if (!normalized) {
      const first = agents[0]
      add({ id: 's:risk', group: 'Sugestões', title: 'O que está em risco?', subtitle: 'Ver os projectos que precisam de atenção', icon: AlertTriangle, run: () => nav('/insights') })
      add({
        id: 's:plan', group: 'Sugestões', title: 'Criar plano com a IA', subtitle: first ? `Para ${first.name}` : 'Pede um plano baseado nos dados reais', icon: Sparkles,
        run: () => first ? askPlan(first) : openAi('Cria um plano com base nos dados reais do workspace.'),
      })
      add({ id: 's:canvas', group: 'Sugestões', title: 'Abrir canvas', subtitle: 'Mapa visual do workspace', icon: PenTool, run: () => nav('/canvas') })
      add({ id: 's:new', group: 'Sugestões', title: 'Novo projecto', subtitle: 'Adicionar um projecto manual', icon: Plus, run: () => nav('/projects?new=1') })
      add({ id: 's:explorer', group: 'Sugestões', title: 'Projectos locais', subtitle: 'Pastas descobertas e importação', icon: FolderKanban, run: () => nav('/local') })
      return list
    }

    const wantsRisk = /(risco|risky|atrasad|bloquead|problema|problem|critic)/.test(normalized)
    const wantsPlan = /(plano|plan|planeia|planear)/.test(normalized)
    const wantsAnalyze = /(analisa|analisar|analyze|analise)/.test(normalized)
    const wantsOpen = /(abre|abrir|open|vai para)/.test(normalized)
    const wantsNew = /(novo|nova|new|add)\s+(projeto|projecto|project)/.test(normalized)

    if (wantsRisk) {
      const risky = agents.filter((a) => a.health !== 'calm').sort((a, b) => b.stats.risk - a.stats.risk)
      risky.slice(0, 6).forEach((agent) => add({
        id: `risk:${agent.id}`,
        group: 'Em risco',
        title: agent.name,
        subtitle: `Risco ${agent.stats.risk} · ${agent.overdueTasks} atraso(s) · ${formatRelative(agent.lastActivityAt)}`,
        icon: AlertTriangle,
        badge: agent.health === 'critical' ? 'CRÍTICO' : 'ATENÇÃO',
        run: () => selectProject(agent),
      }))
      if (risky.length === 0) {
        add({ id: 'risk:none', group: 'Em risco', title: 'Nenhum projecto em risco agora', subtitle: 'Abre a Inteligência para ver todos os sinais', icon: AlertTriangle, run: () => nav('/insights') })
      }
      add({ id: 'risk:insights', group: 'Ver também', title: 'Abrir Inteligência', subtitle: 'Todos os achados e previsões', icon: Brain, run: () => nav('/insights') })
      return list
    }

    const namesTarget = normalized
      .replace(/^.*?\b(?:plano|plan|analisa|analisar|analyze|analise|abre|abrir|open)\b\s*/, '')
      .replace(/\b(?:para|do|da|de|for|o|a|os|as|the|por favor)\b/g, ' ')
      .trim()
    const target = namesTarget ? findAgentByName(agents, namesTarget) : null

    if (wantsNew) {
      add({ id: 'act:new', group: 'Acção', title: 'Criar novo projecto', subtitle: 'Abrir o formulário de projecto', icon: Plus, run: () => nav('/projects?new=1') })
    }
    if (wantsPlan) {
      if (target) {
        add({ id: `plan:${target.id}`, group: 'Acção', title: `Pedir plano para ${target.name}`, subtitle: planPrompt(target).slice(0, 110) + '…', icon: Sparkles, run: () => askPlan(target) })
      } else {
        add({ id: 'plan:any', group: 'Acção', title: 'Pedir plano à IA', subtitle: 'Sem projecto específico; usa o contexto global', icon: Sparkles, run: () => openAi('Cria um plano de próximos passos com base nos dados reais do workspace.') })
      }
    }
    if (wantsAnalyze) {
      if (target) {
        add({ id: `analyze:${target.id}`, group: 'Acção', title: `Analisar ${target.name}`, subtitle: target.localId ? 'Iniciar análise de código local' : 'Sem pasta ligada; pedir à IA', icon: Sparkles, run: () => analyze(target) })
      }
    }
    if (wantsOpen && target) {
      add({ id: `open:${target.id}`, group: 'Acção', title: `Abrir ${target.name}`, subtitle: `Projecto ${projectCode(target.id)} · ${target.className}`, icon: ArrowRight, run: () => openProject(target) })
    }

    if (/(canvas|quadro|board)/.test(normalized)) add({ id: 'nav:canvas', group: 'Navegar', title: 'Abrir canvas', subtitle: 'Canvas infinito', icon: PenTool, run: () => nav('/canvas') })
    if (/(inteligencia|insights|brain|automacoes|conhecimento)/.test(normalized)) add({ id: 'nav:brain', group: 'Navegar', title: 'Abrir Inteligência', subtitle: 'Insights, Brain, Knowledge e Automações', icon: Brain, run: () => nav('/insights') })
    if (/(overview|inicio|home|dashboard)/.test(normalized)) add({ id: 'nav:overview', group: 'Navegar', title: 'Abrir Overview', subtitle: 'Frota de projectos', icon: Sparkles, run: () => nav('/') })
    if (/(definicoes|settings|configuracoes)/.test(normalized)) add({ id: 'nav:settings', group: 'Navegar', title: 'Abrir Definições', subtitle: 'Preferências e workspace', icon: Settings, run: () => nav('/settings') })
    if (/(tema|modo|theme|dark|escuro|claro)/.test(normalized)) {
      const dark = getTheme() === 'dark'
      add({ id: 'theme:toggle', group: 'Acção', title: dark ? 'Mudar para modo claro' : 'Mudar para modo escuro', subtitle: 'Alternar tema da interface', icon: dark ? Sun : Moon, run: () => { toggleTheme() } })
    }

    // Direct project name matches (e.g. "djazi", "backend").
    agents
      .filter((a) => a.name.toLowerCase().includes(normalized) || normalized.split(/\s+/).some((t) => t.length > 2 && a.name.toLowerCase().includes(t)))
      .slice(0, 4)
      .forEach((agent) => add({
        id: `project:${agent.id}`,
        group: 'Projectos',
        title: agent.name,
        subtitle: `${projectCode(agent.id)} · ${agent.className} · nível ${agent.level}`,
        icon: FolderKanban,
        run: () => selectProject(agent),
      }))

    if (results) {
      results.projects.slice(0, 5).forEach((p) => add({
        id: `search:p:${p.id}`, group: 'Resultados · projectos', title: p.name, subtitle: `Projecto P-${String(p.id).padStart(3, '0')}`, icon: FolderKanban,
        run: () => nav(`/projects/${p.id}`),
      }))
      results.tasks.slice(0, 5).forEach((task) => add({
        id: `search:t:${task.id}`, group: 'Resultados · tarefas', title: task.title, subtitle: `Tarefa #${task.id}`, icon: ListChecks,
        run: () => nav(`/projects/${task.project_id}`),
      }))
      results.notes.slice(0, 5).forEach((note) => add({
        id: `search:n:${note.id}`, group: 'Resultados · notas', title: note.title, subtitle: note.kind || 'nota', icon: note.kind === 'link' ? FileText : BookOpen,
        run: () => nav('/knowledge'),
      }))
    }

    if (list.length === 0) {
      add({ id: 'empty:ask', group: 'Sem resultados', title: `Pedir à IA: “${query.trim()}”`, subtitle: 'Nenhum comando direto; abrir o assistente com esta pergunta', icon: Sparkles, run: () => openAi(query.trim()) })
    }
    return list
  }, [agents, bumpData, nav, notify, openAi, query, results])

  useEffect(() => { setActive(0) }, [query, results])

  if (!open) return null

  let lastGroup = ''
  const choose = (item: Item | undefined) => {
    if (!item) return
    onClose()
    void item.run()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (items.length ? (i + 1) % items.length : 0)); return }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (items.length ? (i - 1 + items.length) % items.length : 0)); return }
    if (e.key === 'Enter') { e.preventDefault(); choose(items[active]) }
  }

  return (
    <div className="ov-command-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={panelRef} className="ov-command-panel" role="dialog" aria-modal="true" aria-label="Barra de comando">
        <div className="ov-command-input-row">
          <Search size={18} className="ov-command-search-icon" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="ov-command-list"
            aria-activedescendant={items[active] ? `ov-cmd-opt-${active}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            placeholder="Pergunta ou dá uma ordem… ex: o que está em risco?"
            className="ov-command-input"
          />
          {loading && <Loader2 size={16} className="ov-spin" aria-label="A carregar" />}
          <kbd className="ov-kbd">ESC</kbd>
        </div>

        <div id="ov-command-list" role="listbox" aria-label="Comandos e resultados" className="ov-command-list">
          {items.map((item, index) => {
            const showGroup = item.group !== lastGroup
            lastGroup = item.group
            const Icon = item.icon
            return (
              <div key={item.id}>
                {showGroup && <div className="ov-command-group" role="presentation">{item.group}</div>}
                <button
                  id={`ov-cmd-opt-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  className={`ov-command-item ${index === active ? 'is-active' : ''}`}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(item)}
                >
                  <span className="ov-command-item-icon"><Icon size={15} /></span>
                  <span className="ov-command-item-copy">
                    <span className="ov-command-item-title">{item.title}</span>
                    {item.subtitle && <span className="ov-command-item-sub">{item.subtitle}</span>}
                  </span>
                  {item.badge && <span className="ov-command-badge">{item.badge}</span>}
                  <ArrowRight size={13} className="ov-command-arrow" />
                </button>
              </div>
            )
          })}
        </div>

        <div className="ov-command-foot">
          <span><kbd className="ov-kbd">↑</kbd><kbd className="ov-kbd">↓</kbd> navegar</span>
          <span><kbd className="ov-kbd">↵</kbd> executar</span>
          <span><Command size={11} /> Acções reais sobre os dados locais</span>
        </div>
      </div>
    </div>
  )
}
