import { Route, Routes } from 'react-router';
import Layout from './components/Layout';
import LoginPage from './features/auth/LoginPage';
import ProfilePage from './features/auth/ProfilePage';
import RegisterPage from './features/auth/RegisterPage';
import ProjectDetailPage from './features/projects/ProjectDetailPage';
import ProjectsPage from './features/projects/ProjectsPage';
import TasksPage from './features/tasks/TasksPage';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';

/**
 * Toutes les routes sont déclarées ici une fois pour toutes.
 * Nicolas ajoutera <ProtectedRoute> autour des pages privées (sprint 1).
 */
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Publiques */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Privées */}
        <Route index element={<HomePage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
        <Route path="/profile" element={<ProfilePage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
