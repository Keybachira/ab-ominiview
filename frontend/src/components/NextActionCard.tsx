import { useEffect, useState } from 'react'
import { Check, RotateCcw, Sparkles, X } from 'lucide-react'
import type { ProjectAgent } from '../lib/projectIntel'

interface HistoryEntry {
  id: string
  title: string
  at: number
  status: 'done' | 'rejected' | 'error' | 'undone'
  undo?: () => void
}

interface Props {
  agent: ProjectAgent
  onRefresh: () => void
  onOpenProject: (id: number) => void
  onOpenAi: (prompt: string, projectId: number) => void
  onNavigate: (to: string) => void
  runAnalysis: (agent: ProjectAgent, onProgress?: (value: number) => void) => Promise<void>
}

export default function NextActionCard({
  agent, onRefresh, onOpenProject, onOpenAi, onNavigate, runAnalysis,
}: Props) {
  const [status, setStatus] = useState<'proposed' | 'running' | 'done' | 'error'>('proposed')
  const [dismissed, setDismissed] = useState(false)
  const [showReason, setShowReason] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    setStatus('proposed')
    setDismissed(false)
    setShowReason(false)
    setErrorMsg(null)
    setProgress(0)
  }, [agent.id, agent.nextAction.id])

  useEffect(() => {
    setHistory([])
    setShowHistory(false)
  }, [agent.id])

  const pushHistory = (entry: HistoryEntry) => {
    setHistory((list) => [entry, ...list].slice(0, 6))
  }

  const restore = (entryId?: string) => {
    setDismissed(false)
    setStatus('proposed')
    setShowReason(false)
    setHistory((list) => list.map((entry) => (
      entry.status === 'rejected' && (entryId === undefined || entry.id === entryId)
        ? { ...entry, status: 'undone', undo: undefined }
        : entry
    )))
  }

  const reject = () => {
    const entryId = `${agent.nextAction.id}:${Date.now()}`
    setDismissed(true)
    pushHistory({
      id: entryId,
      title: agent.nextAction.title,
      at: Date.now(),
      status: 'rejected',
      undo: () => restore(entryId),
    })
  }

  const execute = async () => {
    if (status === 'running') return
    setStatus('running')
    setErrorMsg(null)
    setProgress(0)
    try {
      const kind = agent.nextAction.kind
      if (kind === 'analyze') {
        await runAnalysis(agent, (value) => setProgress(value))
      } else if (kind === 'tasks' || kind === 'open') {
        onOpenProject(agent.id)
        onRefresh()
      } else if (kind === 'connect') {
        onNavigate('/local')
      } else if (kind === 'plan') {
        onOpenAi(
          `Cria um plano de próximos passos para o projecto "${agent.name}" com base nos dados reais: ${agent.doneTasks}/${agent.totalTasks} tarefas concluídas, risco ${agent.stats.risk}, nível ${agent.level}. Diz o que fazer primeiro e porquê.`,
          agent.id,
        )
      } else if (kind === 'risk') {
        onNavigate('/insights')
      }
      setStatus('done')
      pushHistory({
        id: `${agent.nextAction.id}:${Date.now()}`,
        title: agent.nextAction.title,
        at: Date.now(),
        status: 'done',
      })
    } catch (e) {
      const message = (e as Error).message || 'A acção falhou.'
      setStatus('error')
      setErrorMsg(message)
      pushHistory({
        id: `${agent.nextAction.id}:${Date.now()}`,
        title: agent.nextAction.title,
        at: Date.now(),
        status: 'error',
      })
    }
  }

  if (dismissed && !showHistory) {
    return (
      <button
        type="button"
        className="ov-ai-mini anim-in"
        onClick={() => setShowHistory(true)}
        title="Abrir sugestão da IA e histórico"
      >
        <Sparkles size={13} />
        <span>IA em pausa</span>
        <span className="ov-ai-mini-dot" />
      </button>
    )
  }

  return (
    <aside className={`ov-next-card anim-in is-${agent.health}`} aria-label={`Próxima melhor acção para ${agent.name}`}>
      <div className="ov-next-head">
        <span className="ov-next-eyebrow"><Sparkles size={12} /> IA · PRÓXIMA ACÇÃO</span>
        {!dismissed && (
          <button type="button" className="ov-next-close" onClick={reject} aria-label="Rejeitar sugestão" title="Rejeitar sugestão">
            <X size={14} />
          </button>
        )}
      </div>

      <div className="ov-next-project">
        <span className={`ov-health-dot is-${agent.health}`} />
        <span className="ov-next-project-name">{agent.name}</span>
        <span className="ov-next-state">
          {status === 'running' ? 'A analisar…' : status === 'done' ? 'Concluído' : status === 'error' ? 'Falhou' : 'IA propõe'}
        </span>
      </div>

      {dismissed ? (
        <>
          <h2 className="ov-next-title">Sugestão rejeitada</h2>
          <p className="ov-next-detail" role="status">Podes repor esta proposta a qualquer momento.</p>
        </>
      ) : (
        <>
          <h2 className="ov-next-title">{agent.nextAction.title}</h2>
          <p className="ov-next-detail">{agent.nextAction.detail}</p>
        </>
      )}

      {status === 'running' && (
        <div className="ov-next-running" role="status" aria-live="polite">
          <span className="ov-pulse-dot is-alert" />
          <span>A analisar…</span>
          <span className="ov-next-progress" aria-hidden="true">
            <span style={{ transform: `scaleX(${progress > 0 ? progress / 100 : 0.18})` }} />
          </span>
        </div>
      )}
      {errorMsg && <p role="alert" className="ov-next-error">{errorMsg}</p>}

      <div className="ov-next-actions">
        {dismissed ? (
          <button
            type="button"
            className="ov-btn ov-btn--primary ov-btn--sm ov-btn--chamfer"
            onClick={() => restore()}
          >
            <RotateCcw size={13} /> Repor
          </button>
        ) : (
          <>
            <button
              type="button"
              className="ov-btn ov-btn--primary ov-btn--sm ov-btn--chamfer"
              onClick={execute}
              disabled={status === 'running'}
            >
              {status === 'running' ? 'A analisar…' : status === 'done' ? <><Check size={13} /> Concluído</> : status === 'error' ? 'Tentar de novo' : agent.nextAction.cta}
            </button>
            {status === 'done' && (
              <button type="button" className="ov-link-btn" onClick={() => setStatus('proposed')}>Repetir</button>
            )}
          </>
        )}
      </div>

      <div className="ov-next-foot">
        <button type="button" className="ov-link-btn" onClick={() => setShowReason((v) => !v)} aria-expanded={showReason}>
          Porquê?
        </button>
        <button type="button" className="ov-link-btn" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>
          Histórico{history.length ? ` (${history.length})` : ''}
        </button>
      </div>
      {showReason && <p className="ov-next-reason">{dismissed ? 'A sugestão foi rejeitada por ti.' : agent.nextAction.reason}</p>}
      {showHistory && (
        <div className="ov-history" role="log" aria-label="Histórico de acções da IA">
          {history.length === 0 && <p className="ov-history-empty">Sem acções nesta sessão.</p>}
          {history.map((entry) => (
            <div key={entry.id} className="ov-history-row">
              <span className={`ov-history-dot is-${entry.status}`} aria-hidden="true" />
              <span className="ov-history-title">{entry.title}</span>
              <time className="ov-history-time" dateTime={new Date(entry.at).toISOString()}>
                {new Date(entry.at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
              </time>
              {entry.undo && (
                <button type="button" className="ov-link-btn" onClick={entry.undo}>Desfazer</button>
              )}
            </div>
          ))}
        </div>
      )}
    </aside>
  )
}
