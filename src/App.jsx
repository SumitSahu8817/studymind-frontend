import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { CommandPaletteProvider } from './context/CommandPaletteContext.jsx';
import Layout from './components/Layout.jsx';
import ColdStartGate from './components/ColdStartGate.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import OnboardingTour from './components/OnboardingTour.jsx';
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import SignupPage from './pages/SignupPage.jsx';
import VerifyOtpPage from './pages/VerifyOtpPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import NotebookPage from './pages/NotebookPage.jsx';
import SharedNotebookPage from './pages/SharedNotebookPage.jsx';
import AdminUsersPage from './pages/AdminUsersPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ColdStartGate>
          <AuthProvider>
            <BrowserRouter>
              <CommandPaletteProvider>
                <Routes>
                  <Route element={<Layout />}>
                    <Route path="/" element={<LandingPage />} />
                    <Route
                      path="/login"
                      element={
                        <PublicOnlyRoute>
                          <LoginPage />
                        </PublicOnlyRoute>
                      }
                    />
                    <Route
                      path="/signup"
                      element={
                        <PublicOnlyRoute>
                          <SignupPage />
                        </PublicOnlyRoute>
                      }
                    />
                    <Route
                      path="/verify-otp"
                      element={
                        <PublicOnlyRoute>
                          <VerifyOtpPage />
                        </PublicOnlyRoute>
                      }
                    />
                    <Route
                      path="/forgot-password"
                      element={
                        <PublicOnlyRoute>
                          <ForgotPasswordPage />
                        </PublicOnlyRoute>
                      }
                    />
                    <Route
                      path="/dashboard"
                      element={
                        <ProtectedRoute>
                          <DashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/notebooks/:id"
                      element={
                        <ProtectedRoute>
                          <NotebookPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="/demo" element={<SharedNotebookPage isDemo />} />
                    <Route path="/share/:shareToken" element={<SharedNotebookPage />} />
                    <Route
                      path="/admin/users"
                      element={
                        <ProtectedRoute requireAdmin>
                          <AdminUsersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                </Routes>
                <CommandPalette />
                <OnboardingTour />
              </CommandPaletteProvider>
            </BrowserRouter>
          </AuthProvider>
        </ColdStartGate>
      </ToastProvider>
    </ThemeProvider>
  );
}
