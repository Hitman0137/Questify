import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import TempLayout from './layouts/TempLayout'
import AIGuide from './pages/AIGuide'
import HeroHQ from './pages/HeroHQ'
import Login from './pages/Login'
import QuestArena from './pages/QuestArena'
import Register from './pages/Register'
import ThemePreview from './pages/ThemePreview'
import WorldMap from './pages/WorldMap'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<TempLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<HeroHQ />} />
          <Route path="/learning-path" element={<WorldMap />} />
          <Route path="/missions/:id" element={<QuestArena />} />
          <Route path="/ai-assistant" element={<AIGuide />} />
          {/* TEMPORARY route — to be removed later */}
          <Route path="/theme-preview" element={<ThemePreview />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
