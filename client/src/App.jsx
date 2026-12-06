import { Routes, Route, useLocation, useNavigationType } from 'react-router-dom'
import { lazy, Suspense, useLayoutEffect, useRef } from 'react'
import Navbar from './components/Navbar'
import Footer from './components/Footer.jsx'
import Landing from './pages/Landing.jsx'
import Login from './pages/Login.jsx'
import Browse from './pages/Browse.jsx'
import Profile from './pages/Profile.jsx'
import Property from './pages/Property.jsx'
import CreateListing from './pages/CreateListing.jsx'
import EditListing from './pages/EditListing.jsx'
import Messages from './pages/Messages.jsx'
import Help from './pages/Help.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import './App.css'

const SearchPreview = import.meta.env.DEV ? lazy(() => import('./pages/SearchPreview.jsx')) : null

function App() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  // Keep the inbox/sidebar mounted when only the selected conversation changes.
  const pageKey = /^\/messages(?:\/|$)/.test(pathname) ? '/messages' : pathname
  const previousPageKey = useRef(pageKey)

  useLayoutEffect(() => {
    const pageChanged = previousPageKey.current !== pageKey
    previousPageKey.current = pageKey
    // Leave history traversal and fragment links to the browser.
    if (pageChanged && navigationType !== 'POP' && !hash) {
      const scrollToTop = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
      scrollToTop()
      // A smooth anchor scroll from the previous page can still affect the next frame.
      const frame = window.requestAnimationFrame(scrollToTop)
      return () => window.cancelAnimationFrame(frame)
    }
  }, [pageKey, navigationType, hash])

  return (
    <div className="app-shell">
      <Navbar />
      <div className="page-transition" key={pageKey}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/help" element={<Help />} />
        <Route path="/browse" element={<RequireAuth><Browse /></RequireAuth>} />
        {import.meta.env.DEV && <Route path="/search-preview" element={<Suspense fallback={<p>Loading preview…</p>}><SearchPreview /></Suspense>} />}
        <Route path="/profile" element={<Profile />} />
        <Route path="/messages" element={<RequireAuth><Messages /></RequireAuth>} />
        <Route path="/messages/:conversationId" element={<RequireAuth><Messages /></RequireAuth>} />
        <Route path="/properties/:id" element={<RequireAuth><Property /></RequireAuth>} />
        <Route
          path="/properties/:id/edit"
          element={<RequireAuth role="subleaser"><EditListing /></RequireAuth>}
        />
        <Route path="/create" element={<RequireAuth role="subleaser"><CreateListing /></RequireAuth>} />
      </Routes>
      </div>
      <Footer />
    </div>
  )
}

export default App
