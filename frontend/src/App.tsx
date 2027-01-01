import { Route, Routes } from 'react-router';
import Layout from './components/Layout';
import { AuthProvider } from './features/auth/AuthProvider';
import { GuestRoute } from './features/auth/GuestRoute';
import LoginPage from './features/auth/LoginPage';
import ProfilePage from './features/auth/ProfilePage';
import { ProtectedRoute } from './features/auth/ProtectedRoute';
import RegisterPage from './features/auth/RegisterPage';
import ProjectDetailPage from './features/projects/ProjectDetailPage';
import ProjectsPage from './features/projects/ProjectsPage';
import TasksPage from './features/tasks/TasksPage';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';

/** Toutes les routes de l'application. Une page privée se déclare sous <ProtectedRoute>. */
export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          {/* Réservées aux visiteurs non connectés */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Privées */}
          <Route element={<ProtectedRoute />}>
            <Route index element={<HomePage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
