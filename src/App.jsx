import { lazy, Suspense, useMemo, useState } from 'react'
import { Users } from 'lucide-react'
import { useAuth } from './context/AuthContext.jsx'
import { CompletionProvider, useCompletion } from './context/CompletionContext.jsx'
import { SettingsContext } from './context/SettingsContext.jsx'
import ClientSidebar from './components/ClientSidebar.jsx'
import StageNav from './components/StageNav.jsx'
import SettingsModal from './components/SettingsModal.jsx'
import SaveIndicator from './components/SaveIndicator.jsx'
import LoginScreen from './components/LoginScreen.jsx'
import Stage1Discovery from './stages/Stage1Discovery.jsx'
import Stage2SolutionSelection from './stages/Stage2SolutionSelection.jsx'
import Stage4DetailedSpec from './stages/Stage4DetailedSpec.jsx'
import Stage5Delivery from './stages/Stage5Delivery.jsx'
import {
  STAGE_DISCOVERY,
  STAGE_SOLUTION,
  STAGE_BPMN,
  STAGE_SPEC,
  STAGE_DELIVERY,
} from './constants/stages.js'

// bpmn-js is large; load the BPMN stage on demand.
const Stage3BpmnWorkflow = lazy(() => import('./stages/Stage3BpmnWorkflow.jsx'))

const STAGE_COMPONENTS = {
  [STAGE_DISCOVERY]: Stage1Discovery,
  [STAGE_SOLUTION]: Stage2SolutionSelection,
  [STAGE_BPMN]: Stage3BpmnWorkflow,
  [STAGE_SPEC]: Stage4DetailedSpec,
  [STAGE_DELIVERY]: Stage5Delivery,
}

function Ambient() {
  return (
    <div className="app-ambient" aria-hidden="true">
      <div className="app-ambient__orb app-ambient__orb--teal" />
      <div className="app-ambient__orb app-ambient__orb--indigo" />
      <div className="app-ambient__orb app-ambient__orb--violet" />
      <div className="app-ambient__grain" />
    </div>
  )
}

export default function App() {
  const { session, user, isLoading, signOut } = useAuth()

  return (
    <>
      <Ambient />
      {isLoading ? null : session ? (
        <Workspace userEmail={user?.email ?? ''} onSignOut={signOut} />
      ) : (
        <LoginScreen />
      )}
    </>
  )
}

function Workspace({ userEmail, onSignOut }) {
  const [activeClientId, setActiveClientId] = useState(null)
  const [currentStage, setCurrentStage] = useState(STAGE_DISCOVERY)
  const [showSettings, setShowSettings] = useState(false)
  const settings = useMemo(() => ({ openSettings: () => setShowSettings(true) }), [])

  return (
    <SettingsContext.Provider value={settings}>
      <CompletionProvider clientId={activeClientId}>
        <div className="app-shell w-full h-dvh flex">
          <ClientSidebar
            activeClientId={activeClientId}
            onClientSelect={setActiveClientId}
            onSettingsClick={() => setShowSettings(true)}
            userEmail={userEmail}
            onSignOut={onSignOut}
          />

          <main className="flex-1 flex flex-col overflow-hidden">
            <header className="titlebar">
              <div className="titlebar-logo">
                <div className="titlebar-mark">BA</div>
                <h1 className="titlebar-text">Bizz AI Pipeline</h1>
              </div>
            </header>

            {activeClientId && (
              <ConnectedStageNav currentStage={currentStage} onStageChange={setCurrentStage} />
            )}

            <div className="stage-content">
              {!activeClientId ? (
                <div className="flex items-center justify-center h-full">
                  <div className="empty-state">
                    <div className="empty-state__icon">
                      <Users size={32} style={{ color: 'var(--accent)' }} />
                    </div>
                    <h2 className="empty-state__title">ברוכים הבאים</h2>
                    <p className="empty-state__desc">
                      בחר לקוח מהרשימה בצד או צור לקוח חדש כדי להתחיל את תהליך הייעוץ
                    </p>
                  </div>
                </div>
              ) : (
                <ActiveStage clientId={activeClientId} stage={currentStage} />
              )}
            </div>
          </main>

          {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
          <SaveIndicator />
        </div>
      </CompletionProvider>
    </SettingsContext.Provider>
  )
}

function ConnectedStageNav({ currentStage, onStageChange }) {
  const { completedStages } = useCompletion()
  return (
    <StageNav
      currentStage={currentStage}
      onStageChange={onStageChange}
      completedStages={completedStages}
    />
  )
}

function ActiveStage({ clientId, stage }) {
  const StageComponent = STAGE_COMPONENTS[stage]
  // Keyed by client + stage so local state never leaks between clients (B3).
  return (
    <Suspense fallback={null}>
      <StageComponent key={`${clientId}-${stage}`} clientId={clientId} />
    </Suspense>
  )
}
