import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Sparkles, X } from 'lucide-react'
import { ChatTab } from './RightPanel'
import { useUI } from '../lib/store'

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function AISheet() {
  const open = useUI((s) => s.aiSheetOpen)
  const closeAi = useUI((s) => s.closeAi)
  const consumePrompt = useUI((s) => s.consumeAiPrompt)
  const ai = useUI((s) => s.aiStatus)
  const refreshAi = useUI((s) => s.refreshAiStatus)
  const prompt = useUI((s) => s.aiPrompt)
  const projectId = useUI((s) => s.aiProjectId)
  const reduceMotion = useReducedMotion()
  const sheetRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    refreshAi()
    const previous = document.activeElement as HTMLElement | null
    const timer = window.setTimeout(() => closeRef.current?.focus(), 40)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeAi()
        return
      }
      // Keep keyboard focus inside the dialog while it is open.
      if (e.key === 'Tab' && sheetRef.current) {
        const nodes = Array.from(sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
          .filter((el) => el.offsetParent !== null)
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
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [open, refreshAi, closeAi])

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="ov-ai-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            onClick={closeAi}
            aria-hidden="true"
          />
          <motion.aside
            ref={sheetRef}
            className="ov-ai-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Assistente IA"
            initial={reduceMotion ? false : { opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 28 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="ov-ai-sheet-head">
              <span className="ov-ai-sheet-mark"><Sparkles size={15} /></span>
              <div className="min-w-0">
                <div className="ov-label">Assistente</div>
                <div className="ov-ai-sheet-title">Camada de IA</div>
              </div>
              <button
                ref={closeRef}
                type="button"
                className="ov-icon-btn"
                onClick={closeAi}
                aria-label="Fechar assistente"
                title="Fechar (Esc)"
              >
                <X size={16} />
              </button>
            </header>
            <div className="ov-ai-sheet-body">
              <ChatTab
                connected={!!ai?.connected}
                aiError={ai?.error || null}
                onRetry={refreshAi}
                initialPrompt={prompt}
                initialProjectId={projectId}
                onPromptConsumed={consumePrompt}
              />
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
