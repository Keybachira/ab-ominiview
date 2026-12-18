import { Gamepad2, Globe2, Layers3, Server, TerminalSquare } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { AgentClass, AgentHealth } from '../lib/projectIntel'

export const CLASS_ICON: Record<AgentClass, LucideIcon> = {
  Web: Globe2,
  API: Server,
  Game: Gamepad2,
  Script: TerminalSquare,
  Monorepo: Layers3,
}

export function AgentGlyph({ agentClass, level, health, size = 'md' }: {
  agentClass: AgentClass
  level: number
  health: AgentHealth
  size?: 'sm' | 'md' | 'lg'
}) {
  const Icon = CLASS_ICON[agentClass]
  return (
    <span className={`ov-glyph ov-glyph--${agentClass.toLowerCase()} ov-glyph--${size} is-${health}`} aria-hidden="true">
      <span className="ov-glyph-shine" />
      <Icon size={size === 'lg' ? 26 : size === 'sm' ? 16 : 20} strokeWidth={1.8} />
      <span className="ov-glyph-eye" />
      <span className="ov-glyph-level">{level}</span>
    </span>
  )
}
