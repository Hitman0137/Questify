import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AuthLoadingScreen from './components/AuthLoadingScreen'
import { AuthProvider } from './context/AuthContext'
import { WarpProvider } from './game/transition/WarpContext'
import ProtectedRoute from './layouts/ProtectedRoute'
import PublicOnlyRoute from './layouts/PublicOnlyRoute'
import TempLayout from './layouts/TempLayout'
import Login from './pages/Login'
import Register from './pages/Register'
import { pingHealth } from './services/api'

const HeroHQ = lazy(() => import('./pages/HeroHQ'))
const Profile = lazy(() => import('./pages/Profile'))
const WorldMap = lazy(() => import('./pages/WorldMap'))
const QuestArenaEntry = lazy(() => import('./pages/QuestArenaEntry'))
const QuestArena = lazy(() => import('./pages/QuestArena'))
const PlayQuest = lazy(() => import('./pages/PlayQuest'))
const QuizPage = lazy(() => import('./pages/QuizPage'))
const AIGuide = lazy(() => import('./pages/AIGuide'))

// TEMPORARY dev-only demo pages
const ThemePreview = import.meta.env.DEV ? lazy(() => import('./pages/ThemePreview')) : null
const WorldMapDemo = import.meta.env.DEV ? lazy(() => import('./pages/WorldMapDemo')) : null
const MissionDemo = import.meta.env.DEV ? lazy(() => import('./pages/MissionDemo')) : null
const QuizDemo = import.meta.env.DEV ? lazy(() => import('./pages/QuizDemo')) : null
const GameDemo = import.meta.env.DEV ? lazy(() => import('./pages/GameDemo')) : null
const CombatDemo = import.meta.env.DEV ? lazy(() => import('./pages/CombatDemo')) : null

function App() {
  useEffect(() => {
    pingHealth()
  }, [])

  return (
    <AuthProvider>
      <BrowserRouter>
        <WarpProvider>
          <Suspense fallback={<AuthLoadingScreen />}>
            <Routes>
              <Route element={<TempLayout />}>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />

                <Route element={<PublicOnlyRoute />}>
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                </Route>

                <Route element={<ProtectedRoute />}>
                  <Route path="/dashboard" element={<HeroHQ />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/learning-path" element={<WorldMap />} />
                  <Route path="/quest-arena" element={<QuestArenaEntry />} />
                  <Route path="/missions/:id" element={<QuestArena />} />
                  <Route path="/missions/:id/play" element={<PlayQuest />} />
                  <Route path="/missions/:id/quiz" element={<QuizPage />} />
                  <Route path="/ai-assistant" element={<AIGuide />} />
                  {import.meta.env.DEV && GameDemo && (
                    <Route path="/dev/game-demo" element={<GameDemo />} />
                  )}
                  {import.meta.env.DEV && CombatDemo && (
                    <Route path="/dev/combat-demo" element={<CombatDemo />} />
                  )}
                </Route>

                {/* TEMPORARY route — development only */}
                {import.meta.env.DEV && ThemePreview && (
                  <Route path="/theme-preview" element={<ThemePreview />} />
                )}
                {/* TEMPORARY route — development only */}
                {import.meta.env.DEV && WorldMapDemo && (
                  <Route path="/dev/world-map-demo" element={<WorldMapDemo />} />
                )}
                {/* TEMPORARY route — development only */}
                {import.meta.env.DEV && MissionDemo && (
                  <Route path="/dev/mission-demo" element={<MissionDemo />} />
                )}
                {/* TEMPORARY route — development only */}
                {import.meta.env.DEV && QuizDemo && (
                  <Route path="/dev/quiz-demo" element={<QuizDemo />} />
                )}
              </Route>
            </Routes>
          </Suspense>
        </WarpProvider>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
