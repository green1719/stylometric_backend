import { Navigate, Route, Routes } from 'react-router-dom'
import { useEffect } from 'react'
import axios from 'axios'
import { useAppSelector } from './app/hooks'
import { getFeedSession } from './shared/api/feedSession'
import { AppNavbar } from './components/AppNavbar'
import { RequestOverlay } from './components/RequestOverlay'
import { AddSamplePage } from './pages/AddSamplePage'
import { FeedPage } from './pages/FeedPage'
import { GridPage } from './pages/GridPage'
import { LoginPage } from './pages/LoginPage'
import { SamplePage } from './pages/SamplePage'

export default function App() {
  const accessToken = useAppSelector((state) => state.auth.accessToken)
  useEffect(() => {
    // Generate the first Redis batch on application load, for guests and signed-in users.
    void axios.get('/api/samples/feed/batch', {
      params: { session: getFeedSession(), batch: 0 },
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    }).catch(() => { /* The feed page shows a retryable error if the service is unavailable. */ })
  }, [accessToken])
  return <main className="app-shell"><Routes><Route path="/grid" element={<GridPage />} /><Route path="/feed/:id?" element={<FeedPage />} /><Route path="/sample/:id" element={<SamplePage />} /><Route path="/add" element={<AddSamplePage />} /><Route path="/login" element={<LoginPage />} /><Route path="*" element={<Navigate to="/grid" replace />} /></Routes><AppNavbar /><RequestOverlay /></main>
}
