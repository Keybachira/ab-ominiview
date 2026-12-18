import { forwardRef } from 'react'
import { AlertTriangle } from 'lucide-react'
import { AgentGlyph } from './AgentGlyph'
import { HEALTH_LABEL, projectCode, type ProjectAgent } from '../lib/projectIntel'

interface Props {
  agent: ProjectAgent
  selected: boolean
  tabbable?: boolean
  onSelect: (id: number) => void
  index: number
}

const ProjectCard = forwardRef<HTMLButtonElement, Props>(function ProjectCard(
  { agent, selected, tabbable = selected, onSelect, index },
  ref,
) {
  return (
    <button
      ref={ref}
      id={`ov-project-${agent.id}`}
      type="button"
      role="option"
      aria-selected={selected}
      tabIndex={tabbable ? 0 : -1}
      onClick={() => onSelect(agent.id)}
      title={`${agent.name} · ${agent.className} · ${HEALTH_LABEL[agent.health]}`}
      className={`ov-project-card anim-in ${selected ? 'is-selected' : ''}`}
      style={{ animationDelay: `${Math.min(index * 28, 180)}ms` }}
    >
      <AgentGlyph agentClass={agent.className} level={agent.level} health={agent.health} size="sm" />
      <span className="ov-project-copy">
        <span className="ov-project-name">{agent.name}</span>
        <span className="ov-project-meta">
          <span>{projectCode(agent.id)}</span>
          <span aria-hidden="true">·</span>
          <span>{agent.className}</span>
        </span>
      </span>
      <span className="ov-project-side">
        {agent.health !== 'calm' && (
          <span className={`ov-project-flag is-${agent.health}`} aria-label={HEALTH_LABEL[agent.health]}>
            {agent.health === 'critical' ? <AlertTriangle size={11} /> : <span className="ov-health-dot" />}
          </span>
        )}
        <span className="ov-project-level" aria-label={`Nível ${agent.level}`}>{agent.level}</span>
      </span>
    </button>
  )
})

export default ProjectCard
