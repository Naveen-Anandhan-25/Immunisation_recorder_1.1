import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './components/AuthContext'
import { ToastProvider } from './components/Toast'
import { LangProvider } from './i18n/LangContext'
import { ParentRoute, AdminRoute } from './components/ProtectedRoute'
import Navbar from './components/Navbar'

import Home           from './pages/Home'
import Register       from './pages/Register'
import Login          from './pages/Login'
import Dashboard      from './pages/Dashboard'
import ChildVaccines  from './pages/ChildVaccines'
import AdminLogin     from './pages/AdminLogin'
import AdminDashboard from './pages/AdminDashboard'

export default function App() {
  return (
    <BrowserRouter>
      <LangProvider>
        <AuthProvider>
          <ToastProvider>
            <div className="min-h-screen bg-teal-50/40">
              <Navbar />
              <Routes>
                <Route path="/"            element={<Home />} />
                <Route path="/register"    element={<Register />} />
                <Route path="/login"       element={<Login />} />
                <Route path="/admin/login" element={<AdminLogin />} />

                <Route path="/dashboard" element={
                  <ParentRoute><Dashboard /></ParentRoute>
                }/>
                <Route path="/child/:id" element={
                  <ParentRoute><ChildVaccines /></ParentRoute>
                }/>
                <Route path="/admin/dashboard" element={
                  <AdminRoute><AdminDashboard /></AdminRoute>
                }/>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </ToastProvider>
        </AuthProvider>
      </LangProvider>
    </BrowserRouter>
  )
}
