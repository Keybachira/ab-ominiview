import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import RightPanel from './components/RightPanel'
import AISheet from './components/AISheet'
import OnboardingWizard from './components/OnboardingWizard'
import { api } from './lib/api'
import { useUI } from './lib/store'
import Workspace from './pages/Workspace'
import LocalProjects from './pages/LocalProjects'
import Explorer from './pages/Explorer'
import Brain from './pages/Brain'
import Overview from './pages/Overview'
import Projects from './pages/Projects'
import ProjectDetail from './pages/ProjectDetail'
import Tasks from './pages/Tasks'
import Knowledge from './pages/Knowledge'
import Analytics from './pages/Analytics'
import Insights from './pages/Insights'
import Automations from './pages/Automations'
import SettingsPage from './pages/Settings'
import AiProvidersPage from './pages/AiProviders'

const CanvasPage = lazy(() => import('./pages/CanvasPage'))

function Toasts() {
  const toasts = useUI((s) => s.toasts)
  const dismiss = useUI((s) => s.dismissToast)
  return (
    <div className="ov-toasts" aria-live="polite" aria-atomic="false">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            type="button"
            layout
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => dismiss(t.id)}
            className={`ov-toast is-${t.tone}`}
            title="Dispensar"
          >
            <span className="ov-toast-title">{t.title}</span>
            {t.message && <span className="ov-toast-message">{t.message}</span>}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}

function Shell() {
  const refreshAi = useUI((s) => s.refreshAiStatus)
  const [showOnboarding, setShowOnboarding] = useState(false)
  useEffect(() => { refreshAi() }, [refreshAi])
  useEffect(() => {
    api.workspaceStatus().then((st) => { if (st.needs_onboarding) setShowOnboarding(true) }).catch(() => { })
  }, [])
  return (
    <div className="ov-shell">
      <a className="ov-skip" href="#main-content">Saltar para o conteúdo</a>
      <Sidebar />
      <div className="ov-shell-main">
        <Topbar />
        <main id="main-content" className="ov-main-region" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/overview" element={<Overview />} />
            <Route path="/workspace" element={<Workspace />} />
            <Route path="/local" element={<LocalProjects />} />
            <Route path="/explorer" element={<Explorer />} />
            <Route path="/brain" element={<Brain />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/canvas" element={<Suspense fallback={<div className="p-6 text-xs text-ink-400">A carregar canvas…</div>}><CanvasPage /></Suspense>} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/knowledge" element={<Knowledge />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/automations" element={<Automations />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/ai-providers" element={<AiProvidersPage />} />
            <Route path="*" element={<div className="p-6 text-sm text-ink-500">Página não encontrada.</div>} />
          </Routes>
        </main>
      </div>
      {/* Only renders when a canvas node is selected (floating inspector). */}
      <RightPanel />
      <AISheet />
      <Toasts />
      <OnboardingWizard open={showOnboarding} onClose={() => setShowOnboarding(false)} />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  )
}
