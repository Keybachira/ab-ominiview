import type {
  DashboardLocal,
  Insight,
  InsightResult,
  LocalDashboardData,
  LocalDashboardProject,
  OverviewData,
  Project,
  Priority,
  ProjectStatus,
} from './types'

export type AgentClass = 'Web' | 'API' | 'Game' | 'Script' | 'Monorepo'
export type AgentHealth = 'calm' | 'warning' | 'critical'
export type AgentActionKind = 'analyze' | 'tasks' | 'connect' | 'plan' | 'risk' | 'open'

export interface AgentStats {
  activity: number
  quality: number
  risk: number
  progress: number
  coverage: number
}

export interface AgentActionProposal {
  id: string
  kind: AgentActionKind
  title: string
  detail: string
  reason: string
  cta: string
  tone: AgentHealth
}

export interface ProjectAgent {
  id: number
  name: string
  description: string
  category: string
  status: ProjectStatus
  priority: Priority
  dueDate: string | null
  updatedAt: string
  sourceType: string
  path: string | null
  localId: number | null
  className: AgentClass
  level: number
  health: AgentHealth
  stats: AgentStats
  problems: number
  openTasks: number
  doneTasks: number
  totalTasks: number
  overdueTasks: number
  inactiveDays: number | null
  lastActivityAt: string | null
  analysisStatus: string
  analysisProgress: number
  hasTests: boolean
  issuesCount: number
  technologies: string[]
  frameworks: string[]
  languages: string[]
  findings: Insight[]
  criticalFindings: number
  warningFindings: number
  code: DashboardLocal | null
  nextAction: AgentActionProposal
}

export const STAT_META: { key: keyof AgentStats; label: string; hint: string }[] = [
  { key: 'activity', label: 'Atividade', hint: 'Recência de commits, alterações e ficheiros. 100 = actividade hoje.' },
  { key: 'quality', label: 'Qualidade', hint: 'Testes, problemas detetados e estado da análise de código.' },
  { key: 'risk', label: 'Risco', hint: 'Prazos vencidos, achados críticos e problemas de código. Quanto menor, melhor.' },
  { key: 'progress', label: 'Progresso', hint: 'Tarefas concluídas sobre o total de tarefas do projecto.' },
  { key: 'coverage', label: 'Cobertura', hint: 'Cobertura da análise de código. 100 = análise concluída.' },
]

export const CLASS_META: Record<AgentClass, { label: string; hint: string }> = {
  Web: { label: 'Web', hint: 'Aplicação web / frontend' },
  API: { label: 'API', hint: 'Serviço, backend ou API' },
  Game: { label: 'Game', hint: 'Jogo, 3D ou experiência interactiva' },
  Script: { label: 'Script', hint: 'Automação, CLI ou script' },
  Monorepo: { label: 'Monorepo', hint: 'Vários pacotes no mesmo repositório' },
}

export const HEALTH_LABEL: Record<AgentHealth, string> = {
  calm: 'Estável',
  warning: 'Em risco',
  critical: 'Crítico',
}

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value))
const unique = (items: string[]) => Array.from(new Set(items.filter(Boolean)))

export function ageDays(iso: string | null | undefined): number | null {
  if (!iso) return null
  const time = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso).getTime()
  if (Number.isNaN(time)) return null
  return Math.max(0, Math.floor((Date.now() - time) / 86_400_000))
}

export function projectCode(id: number): string {
  return `P-${String(id).padStart(3, '0')}`
}

export function classifyProject(project: Project, code: DashboardLocal | null): AgentClass {
  const category = `${project.category || ''} ${code?.app_type || ''}`.toLowerCase()
  const name = project.name.toLowerCase()
  const frameworks = (code?.frameworks || []).join(' ').toLowerCase()
  const markers = (code?.markers || []).join(' ').toLowerCase()

  if (category.includes('api') || category.includes('backend') || category.includes('serviço') || name.includes('backend') || name.includes('api')) return 'API'
  if (category.includes('monorepo') || frameworks.includes('turborepo') || markers.includes('pnpm-workspace')) return 'Monorepo'
  if (category.includes('game') || frameworks.includes('unity') || frameworks.includes('godot') || frameworks.includes('unreal') || frameworks.includes('three.js')) return 'Game'
  if (category.includes('script') || category.includes('cli') || frameworks.includes('commander')) return 'Script'
  return 'Web'
}

function chooseAction(agent: Omit<ProjectAgent, 'nextAction'>): AgentActionProposal {
  const id = (kind: AgentActionKind) => `${agent.id}:${kind}`

  if (agent.overdueTasks > 0) {
    return {
      id: id('tasks'),
      kind: 'tasks',
      title: `Rever ${agent.overdueTasks} tarefa${agent.overdueTasks > 1 ? 's' : ''} em atraso`,
      detail: 'Há prazos vencidos. Vê o que está bloqueado antes de planear a próxima semana.',
      reason: `${agent.overdueTasks} tarefa(s) com prazo vencido; ${agent.criticalFindings} achado(s) crítico(s).`,
      cta: 'Abrir tarefas',
      tone: 'critical',
    }
  }

  if (agent.localId && ['pending', 'running', 'error'].includes(agent.analysisStatus)) {
    return {
      id: id('analyze'),
      kind: 'analyze',
      title: agent.analysisStatus === 'running' ? 'Continuar a análise' : 'Analisar o código',
      detail: 'A análise ainda não está concluída. Vê estrutura, testes e problemas detetados sem executar nada.',
      reason: `analysis_status = ${agent.analysisStatus}${agent.analysisProgress ? ` (${agent.analysisProgress}%)` : ''}.`,
      cta: agent.analysisStatus === 'running' ? 'Ver progresso' : 'Analisar agora',
      tone: 'warning',
    }
  }

  if (!agent.localId) {
    return {
      id: id('connect'),
      kind: 'connect',
      title: 'Ligar a pasta do projecto',
      detail: 'Este agente só tem dados de gestão. Liga o código para ver commits, testes e problemas reais.',
      reason: 'Nenhum projecto local associado a este registo.',
      cta: 'Ligar pasta',
      tone: 'warning',
    }
  }

  if (agent.criticalFindings > 0 || agent.warningFindings > 0) {
    const finding = agent.findings.find((f) => f.severity === 'critical') || agent.findings.find((f) => f.severity === 'warning')
    return {
      id: id('risk'),
      kind: 'risk',
      title: 'Rever os sinais de risco',
      detail: finding?.title || 'Há achados que precisam de decisão antes de avançar.',
      reason: finding?.reason || `${agent.criticalFindings} crítico(s) e ${agent.warningFindings} aviso(s).`,
      cta: 'Ver sinais',
      tone: agent.criticalFindings > 0 ? 'critical' : 'warning',
    }
  }

  if (agent.totalTasks === 0) {
    return {
      id: id('plan'),
      kind: 'plan',
      title: 'Definir o primeiro plano',
      detail: 'Sem tarefas, o nível não consegue medir progresso. A IA pode propor um plano inicial.',
      reason: 'O projecto tem 0 tarefas registadas.',
      cta: 'Pedir plano',
      tone: 'warning',
    }
  }

  if (agent.issuesCount > 0) {
    return {
      id: id('open'),
      kind: 'open',
      title: `Rever ${agent.issuesCount} problema${agent.issuesCount > 1 ? 's' : ''} de código`,
      detail: agent.code?.issues?.[0]?.title || 'A análise encontrou pontos que vale a pena resolver.',
      reason: `${agent.issuesCount} problema(s) no relatório de análise.`,
      cta: 'Ver projecto',
      tone: 'warning',
    }
  }

  return {
    id: id('plan'),
    kind: 'plan',
    title: 'Comparar o plano com a realidade',
    detail: 'O agente está estável. Pede à IA para confrontar o plano com o estado real e sugerir o próximo passo.',
    reason: `Nível ${agent.level}; sem atrasos, bloqueios ou achados críticos.`,
    cta: 'Pedir plano',
    tone: 'calm',
  }
}

function buildAgent(
  project: Project,
  overview: OverviewData['projects'][number] | undefined,
  local: LocalDashboardProject | undefined,
  findings: Insight[],
): ProjectAgent {
  const code = local?.code || null
  const totalTasks = local?.management.task_total ?? overview?.total ?? project.task_total ?? 0
  const doneTasks = local?.management.task_done ?? overview?.done ?? project.task_done ?? 0
  const overdueTasks = local?.management.task_overdue ?? project.task_overdue ?? 0
  const openTasks = Math.max(0, totalTasks - doneTasks)
  const progress = local?.management.progress ?? (totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0)
  const inactiveDays = code?.inactive_days ?? local?.inactive_days ?? ageDays(project.updated_at)
  const analysisStatus = code?.analysis_status ?? 'none'
  const analysisProgress = code?.analysis?.progress ?? 0
  const issuesCount = code?.issues_count ?? 0
  const hasTests = code?.has_tests ?? false
  const criticalFindings = findings.filter((f) => f.severity === 'critical').length
  const warningFindings = findings.filter((f) => f.severity === 'warning').length
  const problemCount = overdueTasks + issuesCount + (analysisStatus === 'error' ? 1 : 0)

  const activity = clamp(Math.round(100 - Math.min(92, (inactiveDays ?? 21) * 2.8)), 8, 100)

  let quality = 100
  quality -= Math.min(38, issuesCount * 8)
  if (code) {
    if (!hasTests) quality -= 14
    if (analysisStatus === 'error') quality -= 24
    else if (analysisStatus !== 'done') quality -= 9
  } else {
    quality -= 10
  }
  if (project.priority === 'critical') quality -= 8
  else if (project.priority === 'high') quality -= 3
  quality -= Math.min(18, warningFindings * 3)
  quality = clamp(Math.round(quality), 5, 100)

  const risk = clamp(Math.round(
    overdueTasks * 22 +
    criticalFindings * 18 +
    warningFindings * 7 +
    issuesCount * 5 +
    (analysisStatus === 'error' ? 12 : 0) +
    (project.priority === 'critical' ? 12 : project.priority === 'high' ? 6 : 0),
  ), 0, 100)

  const coverage = !code
    ? 0
    : analysisStatus === 'done'
      ? 100
      : analysisStatus === 'running'
        ? clamp(analysisProgress || 15, 5, 95)
        : analysisStatus === 'error'
          ? 0
          : 5

  const level = clamp(Math.round(
    activity * 0.3 +
    quality * 0.24 +
    (100 - risk) * 0.24 +
    progress * 0.22,
  ), 1, 99)

  const health: AgentHealth =
    risk >= 65 || criticalFindings > 0 || problemCount >= 4
      ? 'critical'
      : risk >= 35 || warningFindings > 0 || overdueTasks > 0 || problemCount > 0
        ? 'warning'
        : 'calm'

  const base: Omit<ProjectAgent, 'nextAction'> = {
    id: project.id,
    name: project.name,
    description: project.description || code?.description || '',
    category: project.category || code?.app_type || '',
    status: project.status,
    priority: project.priority,
    dueDate: project.due_date,
    updatedAt: project.updated_at,
    sourceType: project.source_type || 'manual',
    path: code?.path || project.source_path || null,
    localId: code?.id ?? local?.id ?? null,
    className: classifyProject(project, code),
    level,
    health,
    stats: { activity, quality, risk, progress, coverage },
    problems: problemCount,
    openTasks,
    doneTasks,
    totalTasks,
    overdueTasks,
    inactiveDays,
    lastActivityAt: code?.last_activity_at ?? project.updated_at,
    analysisStatus,
    analysisProgress,
    hasTests,
    issuesCount,
    technologies: unique([...(code?.frameworks || []), ...(code?.technologies || []), ...(code?.languages || [])]),
    frameworks: code?.frameworks || [],
    languages: code?.languages || [],
    findings,
    criticalFindings,
    warningFindings,
    code,
  }

  return { ...base, nextAction: chooseAction(base) }
}

export function buildAgents(
  projects: Project[],
  overview: OverviewData | null,
  insights: InsightResult | null,
  local: LocalDashboardData | null,
): ProjectAgent[] {
  const overviewMap = new Map((overview?.projects || []).map((p) => [p.id, p]))
  const localMap = new Map((local?.projects || []).map((p) => [p.id, p]))
  const findings = insights?.findings || []

  const source = projects.length
    ? projects
    : (overview?.projects || []).map((p) => ({
      id: p.id,
      name: p.name,
      description: '',
      category: '',
      owners: [],
      status: p.status,
      priority: p.priority,
      start_date: null,
      due_date: p.due_date,
      budget: null,
      created_at: '',
      updated_at: '',
    } as Project))

  return source
    .map((project) => buildAgent(
      project,
      overviewMap.get(project.id),
      localMap.get(project.id),
      findings.filter((f) => f.project_id === project.id),
    ))
    .sort((a, b) => {
      const rank: Record<AgentHealth, number> = { critical: 0, warning: 1, calm: 2 }
      return rank[a.health] - rank[b.health] || b.level - a.level || a.name.localeCompare(b.name)
    })
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function findAgentByName(agents: ProjectAgent[], query: string): ProjectAgent | null {
  const q = normalizeText(query)
  if (!q) return null
  const tokens = q.split(/\s+/).filter(Boolean)
  let best: { agent: ProjectAgent; score: number } | null = null
  for (const agent of agents) {
    const name = normalizeText(agent.name)
    const hay = `${name} ${normalizeText(agent.category)} ${agent.id}`
    let score = 0
    if (name === q) score = 100
    else if (name.includes(q)) score = 80
    else if (hay.includes(q)) score = 60
    else score = tokens.filter((t) => hay.includes(t)).length * 18
    if (score > 0 && (!best || score > best.score)) best = { agent, score }
  }
  return best?.agent || null
}

export function formatRelative(iso: string | null | undefined): string {
  const days = ageDays(iso)
  if (days === null) return 'sem registo'
  if (days === 0) return 'hoje'
  if (days === 1) return 'há 1 dia'
  if (days < 30) return `há ${days} dias`
  if (days < 60) return 'há 1 mês'
  return `há ${Math.round(days / 30)} meses`
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
