import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowUpRight, CheckCircle2, Clock, Code2, FolderOpen, Loader2, Plus,
  RefreshCw, ScanSearch, Sparkles,
} from 'lucide-react'
import { api } from '../lib/api'
import {
  HEALTH_LABEL, STAT_META, buildAgents, projectCode, sleep,
  type ProjectAgent,
} from '../lib/projectIntel'
import { useUI } from '../lib/store'
import type { InsightResult, LocalDashboardData, OverviewData, Project } from '../lib/types'
import HeroBrain from '../components/HeroBrain'
import NextActionCard from '../components/NextActionCard'
import ProjectCard from '../components/ProjectCard'
import StatBar from '../components/StatBar'

export const tooltipStyle = {
  contentStyle: {
    background: 'var(--ov-surface-solid)',
    border: '1px solid var(--ov-border-soft)',
    borderRadius: 14,
    fontSize: 11,
    color: 'var(--ov-text)',
    boxShadow: 'var(--ov-shadow-sm)',
  },
  labelStyle: { color: 'var(--ov-text-2)', fontSize: 10 },
  itemStyle: { color: 'var(--ov-text)' },
  cursor: { fill: 'var(--ov-accent-soft)', stroke: 'var(--ov-accent)' },
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function vscodeHref(path: string): string {
  return `vscode://file/${path.replace(/\\/g, '/')}`
}

function Skeleton() {
  return (
    <div className="ov-main" aria-busy="true" aria-label="A carregar workspace">
      <aside className="ov-list-pane">
        <div className="ov-list-head">
          <span className="ov-skeleton ov-skeleton--label" />
          <span className="ov-skeleton ov-skeleton--chip" />
        </div>
        <div className="ov-project-list">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="ov-project-card ov-skeleton-card">
              <span className="ov-skeleton ov-skeleton--glyph" />
              <span className="ov-skeleton-copy">
                <span className="ov-skeleton ov-skeleton--line" style={{ width: `${62 - i * 6}%` }} />
                <span className="ov-skeleton ov-skeleton--short" />
              </span>
              <span className="ov-skeleton ov-skeleton--num" />
            </div>
          ))}
        </div>
      </aside>
      <div className="ov-hero-pane">
        <div className="ov-hero-skeleton">
          <span className="ov-skeleton ov-skeleton--pill" />
          <span className="ov-skeleton ov-skeleton--orb" />
          <span className="ov-skeleton ov-skeleton--title" />
          <span className="ov-skeleton ov-skeleton--line" style={{ width: '58%' }} />
          <span className="ov-skeleton ov-skeleton--cta" />
        </div>
      </div>
      <aside className="ov-stats-pane">
        <div className="ov-stats-card">
          <span className="ov-skeleton ov-skeleton--label" />
          <span className="ov-skeleton ov-skeleton--level" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="ov-skeleton-stat">
              <span className="ov-skeleton ov-skeleton--short" />
              <span className="ov-skeleton ov-skeleton--bar" />
            </div>
          ))}
        </div>
      </aside>
    </div>
  )
}

function agentPrompt(agent: ProjectAgent): string {
  return `Cria um plano de próximos passos para o projecto "${agent.name}" com base nos dados reais: ${agent.doneTasks}/${agent.totalTasks} tarefas concluídas, risco ${agent.stats.risk}, qualidade ${agent.stats.quality}, nível ${agent.level}. Diz o que fazer primeiro e porquê.`
}

export default function Overview() {
  const nav = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const notify = useUI((s) => s.notify)
  const openAi = useUI((s) => s.openAi)
  const dataRev = useUI((s) => s.dataRev)

  const [projects, setProjects] = useState<Project[]>([])
  const [overview, setOverview] = useState<OverviewData | null>(null)
  const [insights, setInsights] = useState<InsightResult | null>(null)
  const [local, setLocal] = useState<LocalDashboardData | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshedAt, setRefreshedAt] = useState<Date | null>(null)
  const [filter, setFilter] = useState<'all' | 'risk'>('all')
  const [analyzingId, setAnalyzingId] = useState<number | null>(null)
  const mountedRef = useRef(true)
  const firstLoadRef = useRef(true)
  const listRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true)
    else setInitialLoading(true)
    setErr(null)
    const [projectsRes, overviewRes, insightsRes, localRes] = await Promise.allSettled([
      api.projects(),
      api.overview(),
      api.insights(),
      api.localDashboard(30),
    ])
    if (!mountedRef.current) return
    if (projectsRes.status === 'fulfilled') setProjects(projectsRes.value)
    if (overviewRes.status === 'fulfilled') setOverview(overviewRes.value)
    if (insightsRes.status === 'fulfilled') setInsights(insightsRes.value)
    if (localRes.status === 'fulfilled') setLocal(localRes.value)

    const allFailed = [projectsRes, overviewRes, insightsRes, localRes].every((r) => r.status === 'rejected')
    if (allFailed) {
      const reason = projectsRes.status === 'rejected' ? projectsRes.reason : null
      setErr((reason as Error)?.message || 'A API local não respondeu.')
    } else {
      setRefreshedAt(new Date())
    }
    setInitialLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => {
    const silent = !firstLoadRef.current
    firstLoadRef.current = false
    void load(silent)
  }, [load, dataRev])

  const agents = useMemo(
    () => buildAgents(projects, overview, insights, local),
    [projects, overview, insights, local],
  )

  const selectedParam = Number(searchParams.get('project')) || null
  const selectedAgent = agents.find((a) => a.id === selectedParam) || agents[0] || null
  const selectedId = selectedAgent?.id ?? null

  // Keep the URL as the single source of truth for the selected agent.
  useEffect(() => {
    if (!selectedId) return
    if (selectedParam === selectedId) return
    const next = new URLSearchParams(searchParams)
    next.set('project', String(selectedId))
    setSearchParams(next, { replace: true })
  }, [searchParams, selectedId, selectedParam, setSearchParams])

  const selectProject = useCallback((id: number) => {
    const next = new URLSearchParams(searchParams)
    next.set('project', String(id))
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const filteredAgents = useMemo(
    () => (filter === 'risk' ? agents.filter((a) => a.health !== 'calm') : agents),
    [agents, filter],
  )

  const riskCount = agents.filter((a) => a.health !== 'calm').length
  const averageLevel = agents.length
    ? Math.round(agents.reduce((sum, a) => sum + a.level, 0) / agents.length)
    : 0

  const chooseFilter = (nextFilter: 'all' | 'risk') => {
    setFilter(nextFilter)
    if (nextFilter === 'risk') {
      const firstRisky = agents.find((a) => a.health !== 'calm')
      if (firstRisky) selectProject(firstRisky.id)
    }
  }

  const onListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    if (filteredAgents.length === 0) return
    e.preventDefault()
    const current = Math.max(0, filteredAgents.findIndex((a) => a.id === selectedId))
    let nextIndex = current
    if (e.key === 'ArrowDown') nextIndex = (current + 1) % filteredAgents.length
    if (e.key === 'ArrowUp') nextIndex = (current - 1 + filteredAgents.length) % filteredAgents.length
    if (e.key === 'Home') nextIndex = 0
    if (e.key === 'End') nextIndex = filteredAgents.length - 1
    const next = filteredAgents[nextIndex]
    selectProject(next.id)
    window.requestAnimationFrame(() => listRefs.current[nextIndex]?.focus())
  }

  const runAnalysis = useCallback(async (agent: ProjectAgent, onProgress?: (value: number) => void) => {
    if (!agent.localId) throw new Error('Este projecto não tem uma pasta local ligada.')
    setAnalyzingId(agent.id)
    try {
      await api.analyzeLocal(agent.localId)
      onProgress?.(10)
      let finished = false
      for (let i = 0; i < 45; i += 1) {
        await sleep(1600)
        if (!mountedRef.current) return
        const res = await api.localAnalysis(agent.localId)
        const analysis = res.analysis
        if (!analysis) continue
        onProgress?.(analysis.progress || 0)
        if (analysis.status === 'error') throw new Error(analysis.error || 'A análise falhou.')
        if (analysis.status === 'done') { finished = true; break }
      }
      await load(true)
      notify(
        finished ? 'Análise concluída' : 'Análise em curso',
        finished ? `${agent.name} foi analisado.` : `${agent.name} continua a ser analisado em segundo plano.`,
        finished ? 'success' : 'info',
      )
    } finally {
      if (mountedRef.current) setAnalyzingId(null)
    }
  }, [load, notify])

  const analyzeSelected = async () => {
    if (!selectedAgent || analyzingId === selectedAgent.id) return
    if (!selectedAgent.localId) {
      openAi(`Analisa o projecto "${selectedAgent.name}" e diz o que está em risco.`, selectedAgent.id)
      return
    }
    try {
      await runAnalysis(selectedAgent)
    } catch (e) {
      notify('A análise falhou', (e as Error).message, 'error')
    }
  }

  if (initialLoading && agents.length === 0 && !err) {
    return (
      <div className="ov-page">
        <Skeleton />
      </div>
    )
  }

  if (err && agents.length === 0) {
    return (
      <div className="ov-page">
        <div className="ov-state-card ov-error-card anim-in" role="alert">
          <span className="ov-state-icon"><AlertTriangle size={22} /></span>
          <h1 className="ov-state-title">Não foi possível ler o workspace.</h1>
          <p className="ov-state-text">{err}</p>
          <div className="ov-state-actions">
            <button type="button" className="ov-btn ov-btn--primary ov-btn--chamfer" onClick={() => void load(false)}>
              <RefreshCw size={14} /> Tentar novamente
            </button>
            <button type="button" className="ov-btn ov-btn--ghost" onClick={() => nav('/local')}>
              Ver projectos locais
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!selectedAgent) {
    return (
      <div className="ov-page">
        <div className="ov-empty anim-in">
          <div className="ov-empty-orb" aria-hidden="true">
            <span className="ov-empty-eye ov-empty-eye--left" />
            <span className="ov-empty-eye ov-empty-eye--right" />
          </div>
          <span className="ov-label">Workspace vazio</span>
          <h1 className="ov-empty-title">Ainda não há agentes para observar.</h1>
          <p className="ov-empty-text">
            Adiciona um projecto manual ou liga uma pasta do computador. O OMNIVIEW transforma tarefas,
            commits e análise de código em sinais simples.
          </p>
          <div className="ov-state-actions">
            <button type="button" className="ov-btn ov-btn--primary ov-btn--chamfer" onClick={() => nav('/projects?new=1')}>
              <Plus size={15} /> ADD PROJECT
            </button>
            <button type="button" className="ov-btn ov-btn--ghost" onClick={() => nav('/local')}>
              <FolderOpen size={15} /> Ligar pasta
            </button>
          </div>
        </div>
      </div>
    )
  }

  const isAnalyzing = analyzingId === selectedAgent.id
  const updatedLabel = refreshedAt
    ? refreshedAt.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
    : '—'

  return (
    <div className="ov-page">
      <div className="ov-main">
        {/* ZONA 1 — lista de projectos */}
        <aside className="ov-list-pane" aria-label="Projectos">
          <div className="ov-list-head">
            <div className="ov-list-title">
              <span className="ov-label">Projectos</span>
              <span className="ov-count">{pad2(filteredAgents.length)}</span>
            </div>
            <div className="ov-segmented" role="group" aria-label="Filtrar projectos">
              <button
                type="button"
                className={filter === 'all' ? 'is-active' : ''}
                aria-pressed={filter === 'all'}
                onClick={() => chooseFilter('all')}
              >
                Todos
              </button>
              <button
                type="button"
                className={filter === 'risk' ? 'is-active is-alert' : ''}
                aria-pressed={filter === 'risk'}
                onClick={() => chooseFilter('risk')}
              >
                Em risco {riskCount > 0 && <span>{riskCount}</span>}
              </button>
            </div>
          </div>
          <div className="ov-list-meta" aria-live="polite">
            <span>{pad2(agents.length)} agentes</span>
            <span aria-hidden="true">·</span>
            <span className={riskCount > 0 ? 'is-alert' : ''}>{riskCount} em risco</span>
            <span aria-hidden="true">·</span>
            <span>nível médio {averageLevel}</span>
          </div>

          <div
            className="ov-project-scroll"
            onKeyDown={onListKeyDown}
          >
            {filteredAgents.length === 0 && (
              <div className="ov-list-empty">
                <CheckCircle2 size={18} />
                <div>
                  <strong>Nenhum agente em risco.</strong>
                  <span>Bom sinal. Volta a “Todos” para ver a frota.</span>
                </div>
                <button type="button" className="ov-link-btn" onClick={() => chooseFilter('all')}>Ver todos</button>
              </div>
            )}
            <div
              className="ov-project-list"
              role="listbox"
              aria-label="Projectos"
              aria-activedescendant={selectedId ? `ov-project-${selectedId}` : undefined}
            >
              {filteredAgents.map((agent, index) => (
                <ProjectCard
                  key={agent.id}
                  ref={(el) => { listRefs.current[index] = el }}
                  agent={agent}
                  selected={agent.id === selectedId}
                  tabbable={agent.id === selectedId || (!filteredAgents.some((a) => a.id === selectedId) && index === 0)}
                  onSelect={selectProject}
                  index={index}
                />
              ))}
            </div>
            <button
              type="button"
              className="ov-add-card"
              onClick={() => nav('/projects?new=1')}
              aria-label="Adicionar projecto"
            >
              <span className="ov-add-icon"><Plus size={17} /></span>
              <span className="ov-add-copy">
                <span className="ov-add-title">ADD PROJECT</span>
                <span className="ov-add-sub">Novo agente na frota</span>
              </span>
            </button>
          </div>
        </aside>

        {/* ZONA 2 — hero / Project Brain */}
        <div className="ov-hero-pane">
          <HeroBrain
            agent={selectedAgent}
            analyzing={isAnalyzing}
            onStart={() => nav(`/projects/${selectedAgent.id}`)}
            onOpen={() => nav('/canvas')}
          />
        </div>

        {/* ZONA 3 — stats + skills */}
        <aside className="ov-stats-pane" aria-label="Sinais e skills do projecto">
          <div className="ov-stats-card">
            <div className="ov-stats-head">
              <span className="ov-label">Sinal do agente</span>
              <span className="ov-mono">{projectCode(selectedAgent.id)}</span>
            </div>

            <div className="ov-level-block">
              <span className="ov-level-number">{selectedAgent.level}</span>
              <div className="ov-level-copy">
                <span className="ov-label">LEVEL</span>
                <span className={`ov-status-pill is-${selectedAgent.health}`}>
                  <span className="ov-health-dot" />
                  {HEALTH_LABEL[selectedAgent.health]}
                </span>
              </div>
            </div>
            <p className="ov-level-caption">
              Saúde do projecto:{' '}
              {selectedAgent.health === 'calm'
                ? 'sinais estáveis, sem bloqueios críticos.'
                : selectedAgent.health === 'warning'
                  ? 'há sinais que merecem atenção antes de avançar.'
                  : 'há problemas críticos a resolver primeiro.'}
            </p>

            <div className="ov-stats-list">
              {STAT_META.map((stat, index) => (
                <StatBar
                  key={stat.key}
                  label={stat.label}
                  value={selectedAgent.stats[stat.key]}
                  hint={stat.hint}
                  tone={stat.key === 'risk' ? 'risk' : 'default'}
                  delay={index * 45}
                />
              ))}
            </div>

            <div className="ov-skills">
              <div className="ov-skills-head">
                <span className="ov-label">Skills</span>
                <span className="ov-mono">3 acções</span>
              </div>

              <button
                type="button"
                className="ov-skill"
                onClick={() => void analyzeSelected()}
                disabled={isAnalyzing}
              >
                <span className="ov-skill-icon">
                  {isAnalyzing ? <Loader2 size={15} className="ov-spin" /> : <ScanSearch size={15} />}
                </span>
                <span className="ov-skill-copy">
                  <span className="ov-skill-title">{isAnalyzing ? 'A analisar…' : 'Analisar'}</span>
                  <span className="ov-skill-sub">
                    {!selectedAgent.localId ? 'Sem pasta ligada · pede à IA' : isAnalyzing ? 'A acompanhar o progresso' : selectedAgent.analysisStatus === 'done' ? 'Re-analisar código local' : 'Iniciar análise de código'}
                  </span>
                </span>
                {isAnalyzing ? <span className="ov-pulse-dot is-alert" /> : <ArrowUpRight size={14} />}
              </button>

              {selectedAgent.path ? (
                <a
                  className="ov-skill"
                  href={vscodeHref(selectedAgent.path)}
                  title={`Abrir ${selectedAgent.path} no VS Code`}
                >
                  <span className="ov-skill-icon"><Code2 size={15} /></span>
                  <span className="ov-skill-copy">
                    <span className="ov-skill-title">Abrir no VS Code</span>
                    <span className="ov-skill-sub">Directório local do projecto</span>
                  </span>
                  <ArrowUpRight size={14} />
                </a>
              ) : (
                <button
                  type="button"
                  className="ov-skill is-disabled"
                  onClick={() => notify('Sem directório ligado', 'Liga a pasta do projecto para abrir no VS Code.', 'warning')}
                >
                  <span className="ov-skill-icon"><Code2 size={15} /></span>
                  <span className="ov-skill-copy">
                    <span className="ov-skill-title">Abrir no VS Code</span>
                    <span className="ov-skill-sub">Sem directório ligado</span>
                  </span>
                  <ArrowUpRight size={14} />
                </button>
              )}

              <button
                type="button"
                className="ov-skill"
                onClick={() => openAi(agentPrompt(selectedAgent), selectedAgent.id)}
              >
                <span className="ov-skill-icon"><Sparkles size={15} /></span>
                <span className="ov-skill-copy">
                  <span className="ov-skill-title">Pedir plano à IA</span>
                  <span className="ov-skill-sub">Próximos passos com dados reais</span>
                </span>
                <ArrowUpRight size={14} />
              </button>
            </div>

            <div className="ov-stats-foot">
              <span><Clock size={11} /> Actualizado {updatedLabel}</span>
              <button
                type="button"
                className="ov-icon-btn ov-icon-btn--sm"
                onClick={() => void load(true)}
                disabled={refreshing}
                aria-label="Actualizar dados"
                title="Actualizar dados"
              >
                <RefreshCw size={13} className={refreshing ? 'ov-spin' : ''} />
              </button>
            </div>
          </div>
        </aside>
      </div>

      <NextActionCard
        agent={selectedAgent}
        onRefresh={() => void load(true)}
        onOpenProject={(id) => nav(`/projects/${id}`)}
        onOpenAi={(prompt, projectId) => openAi(prompt, projectId)}
        onNavigate={(to) => nav(to)}
        runAnalysis={runAnalysis}
      />
    </div>
  )
}
