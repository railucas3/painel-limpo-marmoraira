import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import SplashScreen from './pages/SplashScreen';
import Login from './pages/Login';
import AdminLayout from './layouts/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import Marmorarias from './pages/admin/Marmorarias';
import Settings from './pages/admin/Settings';
import UserDashboard from './pages/UserDashboard';
import CustomTitlebar from './components/CustomTitlebar';

function ProtectedRoute({ children, role }) {
  const { signed, loading, user } = useAuth();

  if (loading) return null;
  if (!signed) return <Navigate to="/login" />;
  if (role && user.role !== role) return <Navigate to="/" />;

  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <div className="h-screen flex flex-col overflow-hidden bg-background text-foreground font-sans">
          <CustomTitlebar />
          <div className="flex-1 overflow-hidden">
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<SplashScreen />} />
                <Route path="/login" element={<Login />} />

                <Route
                  path="/dashboard/*"
                  element={
                    <ProtectedRoute role="USER">
                      <UserDashboard />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/*"
                  element={
                    <ProtectedRoute role="SUPER_ADMIN">
                      <AdminLayout>
                        <Routes>
                          <Route path="dashboard" element={<AdminDashboard />} />
                          <Route path="marmorarias" element={<Marmorarias />} />
                          <Route path="settings" element={<Settings />} />
                          <Route path="*" element={<Navigate to="dashboard" />} />
                        </Routes>
                      </AdminLayout>
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </BrowserRouter>
          </div>
        </div>
      </ThemeProvider>
    </AuthProvider>
  );
}
