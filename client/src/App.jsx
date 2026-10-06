import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Landing from './pages/Landing.jsx'
import Login from './pages/Login.jsx'
import Browse from './pages/Browse.jsx'
import Profile from './pages/Profile.jsx'
import Property from './pages/Property.jsx'
import CreateListing from './pages/CreateListing.jsx'
import EditListing from './pages/EditListing.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import './App.css'

function App() {
  return (
    <div>
      <Navbar />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/browse" element={<RequireAuth><Browse /></RequireAuth>} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/properties/:id" element={<RequireAuth><Property /></RequireAuth>} />
        <Route
          path="/properties/:id/edit"
          element={<RequireAuth role="subleaser"><EditListing /></RequireAuth>}
        />
        <Route path="/create" element={<RequireAuth role="subleaser"><CreateListing /></RequireAuth>} />
      </Routes>
    </div>
  )
}

export default App