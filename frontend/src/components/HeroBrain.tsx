import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle, ArrowUpRight, Check, ChevronDown, Clock, Copy, FolderOpen, GitBranch,
  ListChecks, ShieldAlert, Sparkles, Wrench,
} from 'lucide-react'
import { CLASS_META, HEALTH_LABEL, formatRelative, projectCode, type ProjectAgent } from '../lib/projectIntel'
import { useUI } from '../lib/store'
import { CLASS_ICON } from './AgentGlyph'

interface Props {
  agent: ProjectAgent
  onStart: () => void
  onOpen: () => void
  analyzing?: boolean
}

const NETWORK_NODES = [
  [58, 70], [82, 46], [108, 40], [136, 56], [154, 82], [148, 114],
  [128, 140], [94, 150], [64, 130], [46, 98], [100, 94], [124, 98],
]
const NETWORK_EDGES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0],
  [0, 10], [2, 10], [5, 10], [7, 10], [8, 10], [3, 11], [5, 11], [6, 11], [1, 10],
]

const ANALYSIS_LABEL: Record<string, string> = {
  done: 'Concluída',
  running: 'A analisar…',
  pending: 'Por analisar',
  error: 'Erro na análise',
  none: 'Sem análise',
}

const SOURCE_LABEL: Record<string, string> = {
  git: 'commit git',
  alterações: 'alterações de ficheiros',
  ficheiros: 'últimos ficheiros',
  descoberta: 'descoberta',
}

export default function HeroBrain({ agent, onStart, onOpen, analyzing = false }: Props) {
  const reduceMotion = useReducedMotion()
  const notify = useUI((s) => s.notify)
  const [copied, setCopied] = useState(false)
  const ClassIcon = CLASS_ICON[agent.className]
  const analysisStatus = analyzing ? 'running' : agent.analysisStatus
  const analysisProgress = analyzing ? Math.max(agent.analysisProgress, 12) : agent.analysisProgress

  const copyPath = async () => {
    if (!agent.path) return
    try {
      await navigator.clipboard.writeText(agent.path)
      setCopied(true)
      notify('Directório copiado', agent.path, 'success')
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      notify('Não foi possível copiar', agent.path, 'error')
    }
  }

  const motionProps = reduceMotion
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, y: 8 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -6 },
        transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
      }

  return (
    <section className="ov-hero" aria-label={`Project brain de ${agent.name}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={agent.id} className="ov-hero-content" {...motionProps}>
          <div className="ov-hero-head">
            <span className="ov-class-pill">
              <ClassIcon size={13} strokeWidth={1.8} />
              {CLASS_META[agent.className].label}
            </span>
            <span className={`ov-status-pill is-${agent.health}`}>
              <span className="ov-health-dot" />
              {HEALTH_LABEL[agent.health]}
            </span>
            <span className="ov-hero-id">{projectCode(agent.id)}</span>
          </div>

          <div className={`ov-brain-stage is-${agent.health}`}>
            <div className="ov-brain-aura" aria-hidden="true" />
            <div className={`ov-brain is-${agent.health}`} aria-hidden="true">
              <svg className="ov-brain-rings" viewBox="0 0 400 400">
                <circle cx="200" cy="200" r="190" className="ov-ring ov-ring--outer" />
                <circle cx="200" cy="200" r="164" className="ov-ring ov-ring--dash" />
                <circle cx="200" cy="200" r="118" className="ov-ring ov-ring--inner" />
              </svg>
              <svg className="ov-brain-level-ring" viewBox="0 0 400 400">
                <circle cx="200" cy="200" r="140" className="ov-ring ov-ring--level-track" pathLength={100} />
                <circle
                  cx="200" cy="200" r="140"
                  className="ov-ring ov-ring--level"
                  pathLength={100}
                  strokeDasharray={`${agent.level} ${100 - agent.level}`}
                  transform="rotate(-90 200 200)"
                />
              </svg>
              <span className="ov-orbit ov-orbit--1"><i /></span>
              <span className="ov-orbit ov-orbit--2"><i /></span>

              <div className="ov-orb">
                <span className="ov-orb-glass" />
                <div className="ov-orb-core">
                  <svg className="ov-brain-network" viewBox="0 0 200 200">
                    <g className="ov-network-edges">
                      {NETWORK_EDGES.map(([a, b], i) => {
                        const [x1, y1] = NETWORK_NODES[a]
                        const [x2, y2] = NETWORK_NODES[b]
                        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
                      })}
                    </g>
                    <g className="ov-network-nodes">
                      {NETWORK_NODES.map(([x, y], i) => (
                        <circle key={i} cx={x} cy={y} r={i === 10 ? 3.4 : 2.2} />
                      ))}
                    </g>
                  </svg>
                  <span className="ov-eye ov-eye--left" />
                  <span className="ov-eye ov-eye--right" />
                </div>
                <span className="ov-orb-glint" />
              </div>

              <span className="ov-brain-chip ov-brain-chip--top">
                {agent.health === 'calm' ? <Sparkles size={11} /> : <ShieldAlert size={11} />}
                {agent.health === 'critical' ? 'ALERTA' : agent.health === 'warning' ? 'SINAL' : 'SINAL'}
              </span>
              <span className="ov-brain-chip ov-brain-chip--bottom">
                <span className={`ov-pulse-dot ${analysisStatus === 'running' ? 'is-alert' : ''}`} />
                {analysisStatus === 'running' ? 'A analisar…' : agent.health === 'calm' ? 'Calmo' : 'Pulsa atenção'}
              </span>
            </div>
          </div>

          <div className="ov-hero-copy">
            <h1 className="ov-hero-name">{agent.name}</h1>
            <p className="ov-hero-desc">
              {agent.description || 'Sem descrição. Abre o projecto para adicionar contexto e objectivos.'}
            </p>
            <div className="ov-hero-meta">
              <span><Clock size={12} /> {agent.inactiveDays === 0 ? 'Actividade hoje' : `Actividade ${formatRelative(agent.lastActivityAt)}`}</span>
              <span><ListChecks size={12} /> {agent.doneTasks}/{agent.totalTasks} tarefas</span>
              <span><AlertTriangle size={12} /> {agent.problems} problema{agent.problems === 1 ? '' : 's'}</span>
            </div>
          </div>

          <div className="ov-hero-actions">
            <button type="button" className="ov-btn ov-btn--primary ov-btn--chamfer" onClick={onStart}>
              START <ArrowUpRight size={16} />
            </button>
            <button type="button" className="ov-btn ov-btn--ghost" onClick={onOpen}>
              Ver detalhes
            </button>
            {agent.health !== 'calm' && (
              <span className={`ov-hero-note is-${agent.health}`}>
                <span className="ov-health-dot" /> {agent.nextAction.title}
              </span>
            )}
          </div>

          <div className="ov-drawers">
            <details className="ov-drawer">
              <summary>
                <span className="ov-label">Stack &amp; directório</span>
                <ChevronDown size={14} className="ov-drawer-chev" />
              </summary>
              <div className="ov-drawer-body">
                {agent.technologies.length > 0 ? (
                  <div className="ov-chip-row">
                    {agent.technologies.slice(0, 14).map((tech) => <span key={tech} className="ov-chip">{tech}</span>)}
                  </div>
                ) : (
                  <p className="ov-drawer-note">Ainda não há stack detetada para este projecto.</p>
                )}
                {agent.path ? (
                  <div className="ov-path">
                    <FolderOpen size={13} />
                    <code title={agent.path}>{agent.path}</code>
                    <button type="button" onClick={copyPath} aria-label="Copiar directório" title="Copiar directório">
                      {copied ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  </div>
                ) : (
                  <p className="ov-drawer-note">Sem directório local ligado.</p>
                )}
              </div>
            </details>

            <details className="ov-drawer">
              <summary>
                <span className="ov-label">Estado da análise</span>
                <ChevronDown size={14} className="ov-drawer-chev" />
              </summary>
              <div className="ov-drawer-body">
                <div className="ov-analysis-line">
                  <span className={`ov-health-dot ${analysisStatus === 'running' ? 'is-warning' : ''}`} />
                  <span>{ANALYSIS_LABEL[analysisStatus] || analysisStatus}</span>
                  <span className="ov-mono">{analysisProgress ? `${analysisProgress}%` : '—'}</span>
                </div>
                <dl className="ov-facts">
                  <div><dt>Testes</dt><dd>{agent.hasTests ? 'detetados' : 'não detetados'}</dd></div>
                  <div><dt>Problemas</dt><dd>{agent.issuesCount}</dd></div>
                  <div><dt>Arquitectura</dt><dd>{agent.code?.architecture || 'por determinar'}</dd></div>
                  <div><dt>Ficheiros</dt><dd>{agent.code?.file_count ?? '—'}</dd></div>
                </dl>
              </div>
            </details>

            <details className="ov-drawer">
              <summary>
                <span className="ov-label">Actividade</span>
                <ChevronDown size={14} className="ov-drawer-chev" />
              </summary>
              <div className="ov-drawer-body">
                <dl className="ov-facts">
                  <div><dt>Último sinal</dt><dd>{formatRelative(agent.lastActivityAt)}</dd></div>
                  <div><dt>Origem</dt><dd>{SOURCE_LABEL[agent.code?.last_activity_source || ''] || 'registo local'}</dd></div>
                  <div><dt>Alterações</dt><dd>{agent.code?.changes_count ?? 0}</dd></div>
                  <div>
                    <dt>Git</dt>
                    <dd className="ov-inline">
                      <GitBranch size={11} /> {agent.code?.git_present ? (agent.code.git_branch || 'git') : 'sem git'}
                    </dd>
                  </div>
                </dl>
                {agent.code?.last_change_summary && (
                  <p className="ov-drawer-note"><Wrench size={11} /> {agent.code.last_change_summary}</p>
                )}
                {!agent.code && <p className="ov-drawer-note">Liga a pasta do projecto para acompanhar commits e alterações.</p>}
              </div>
            </details>
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  )
}
