import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { WarpProvider } from './game/transition/WarpContext'
import ProtectedRoute from './layouts/ProtectedRoute'
import PublicOnlyRoute from './layouts/PublicOnlyRoute'
import TempLayout from './layouts/TempLayout'
import AIGuide from './pages/AIGuide'
import HeroHQ from './pages/HeroHQ'
import Login from './pages/Login'
import MissionDemo from './pages/MissionDemo'
import PlayQuest from './pages/PlayQuest'
import Profile from './pages/Profile'
import QuestArena from './pages/QuestArena'
import QuestArenaEntry from './pages/QuestArenaEntry'
import QuizPage from './pages/QuizPage'
import Register from './pages/Register'
import ThemePreview from './pages/ThemePreview'
import WorldMap from './pages/WorldMap'
import WorldMapDemo from './pages/WorldMapDemo'

// TEMPORARY dev-only demo page
const QuizDemo = import.meta.env.DEV ? lazy(() => import('./pages/QuizDemo')) : null
const GameDemo = import.meta.env.DEV ? lazy(() => import('./pages/GameDemo')) : null
const CombatDemo = import.meta.env.DEV ? lazy(() => import('./pages/CombatDemo')) : null

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <WarpProvider>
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
                  <Route
                    path="/dev/game-demo"
                    element={
                      <Suspense fallback={null}>
                        <GameDemo />
                      </Suspense>
                    }
                  />
                )}
                {import.meta.env.DEV && CombatDemo && (
                  <Route
                    path="/dev/combat-demo"
                    element={
                      <Suspense fallback={null}>
                        <CombatDemo />
                      </Suspense>
                    }
                  />
                )}
              </Route>

              {/* TEMPORARY route — development only */}
              {import.meta.env.DEV && <Route path="/theme-preview" element={<ThemePreview />} />}
              {/* TEMPORARY route — development only */}
              {import.meta.env.DEV && <Route path="/dev/world-map-demo" element={<WorldMapDemo />} />}
              {/* TEMPORARY route — development only */}
              {import.meta.env.DEV && <Route path="/dev/mission-demo" element={<MissionDemo />} />}
              {/* TEMPORARY route — development only */}
              {import.meta.env.DEV && QuizDemo && (
                <Route
                  path="/dev/quiz-demo"
                  element={
                    <Suspense fallback={null}>
                      <QuizDemo />
                    </Suspense>
                  }
                />
              )}
            </Route>
          </Routes>
        </WarpProvider>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
