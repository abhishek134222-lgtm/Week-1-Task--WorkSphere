import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  BarChart3,
  CheckSquare,
  Folder,
  History,
  LayoutGrid,
  User,
  Users,
  UsersRound,
} from 'lucide-react';
import { AuthProvider, getDashboardPathForRole, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import StartupSplash from './components/StartupSplash';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import LoginPage from './pages/LoginPage';
import CreateAccountPage from './pages/CreateAccountPage';
import NotFoundPage from './pages/NotFoundPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import ManagerDashboard from './pages/manager/ManagerDashboard';
import EmployeeDashboard from './pages/employee/EmployeeDashboard';
import TeamsView from './pages/shared/TeamsView';
import ProjectsView from './pages/shared/ProjectsView';
import ReportsView from './pages/shared/ReportsView';
import ProfileView from './pages/employee/ProfileView';
import TaskHistoryPage from './pages/shared/TaskHistoryPage';

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/teams', label: 'Teams', icon: UsersRound },
  { to: '/admin/projects', label: 'Projects', icon: Folder },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
  { to: '/admin/profile', label: 'Profile', icon: User },
];

const MANAGER_NAV = [
  { to: '/manager', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/manager/projects', label: 'Projects', icon: Folder },
  { to: '/manager/team', label: 'Team', icon: UsersRound },
  { to: '/manager/users', label: 'Users', icon: Users },
  { to: '/manager/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/manager/history', label: 'History', icon: History },
  { to: '/manager/reports', label: 'Reports', icon: BarChart3 },
  { to: '/manager/profile', label: 'Profile', icon: User },
];

const EMPLOYEE_NAV = [
  { to: '/employee', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/employee/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/employee/history', label: 'History', icon: History },
  { to: '/employee/projects', label: 'Projects', icon: Folder },
  { to: '/employee/profile', label: 'Profile', icon: User },
];

function DocumentTitleUpdater() {
  const { pathname } = useLocation();

  useEffect(() => {
    const titles = {
      '/login': 'Sign In · WorkSphere',
      '/create-account': 'Create Account · WorkSphere',
      '/admin': 'Admin Dashboard · WorkSphere',
      '/admin/users': 'Users · WorkSphere',
      '/admin/teams': 'Teams · WorkSphere',
      '/admin/projects': 'Projects · WorkSphere',
      '/admin/reports': 'Reports · WorkSphere',
      '/admin/profile': 'Profile · WorkSphere',
      '/manager': 'Manager Dashboard · WorkSphere',
      '/manager/projects': 'Projects · WorkSphere',
      '/manager/team': 'Team · WorkSphere',
      '/manager/users': 'Users · WorkSphere',
      '/manager/tasks': 'Tasks · WorkSphere',
      '/manager/history': 'History · WorkSphere',
      '/manager/reports': 'Reports · WorkSphere',
      '/manager/profile': 'Profile · WorkSphere',
      '/employee': 'Dashboard · WorkSphere',
      '/employee/tasks': 'My Tasks · WorkSphere',
      '/employee/history': 'History · WorkSphere',
      '/employee/projects': 'Projects · WorkSphere',
      '/employee/profile': 'Profile · WorkSphere',
    };
    document.title = titles[pathname] || 'WorkSphere';
  }, [pathname]);

  return null;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getDashboardPathForRole(user.role)} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <StartupSplash>
          <AuthProvider>
            <BrowserRouter>
              <DocumentTitleUpdater />
              <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/create-account" element={<CreateAccountPage />} />
          <Route path="/" element={<RootRedirect />} />

          {/* Admin routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AppLayout navItems={ADMIN_NAV}>
                  <AdminDashboard />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AppLayout navItems={ADMIN_NAV}>
                  <AdminDashboard usersOnly />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/teams"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AppLayout navItems={ADMIN_NAV}>
                  <TeamsView />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/projects"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AppLayout navItems={ADMIN_NAV}>
                  <ProjectsView />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AppLayout navItems={ADMIN_NAV}>
                  <ReportsView />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/profile"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AppLayout navItems={ADMIN_NAV}>
                  <ProfileView />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          {/* Manager routes */}
          <Route
            path="/manager"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <AppLayout navItems={MANAGER_NAV}>
                  <ManagerDashboard />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/projects"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <AppLayout navItems={MANAGER_NAV}>
                  <ProjectsView />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/team"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <AppLayout navItems={MANAGER_NAV}>
                  <TeamsView />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/users"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <AppLayout navItems={MANAGER_NAV}>
                  <AdminDashboard usersOnly />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/tasks"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <AppLayout navItems={MANAGER_NAV}>
                  <ManagerDashboard tasksOnly />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/history"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <AppLayout navItems={MANAGER_NAV}>
                  <TaskHistoryPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/reports"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <AppLayout navItems={MANAGER_NAV}>
                  <ReportsView />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/profile"
            element={
              <ProtectedRoute allowedRoles={['MANAGER']}>
                <AppLayout navItems={MANAGER_NAV}>
                  <ProfileView />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          {/* Employee routes */}
          <Route
            path="/employee"
            element={
              <ProtectedRoute allowedRoles={['EMPLOYEE']}>
                <AppLayout navItems={EMPLOYEE_NAV}>
                  <EmployeeDashboard />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/employee/tasks"
            element={
              <ProtectedRoute allowedRoles={['EMPLOYEE']}>
                <AppLayout navItems={EMPLOYEE_NAV}>
                  <EmployeeDashboard tasksOnly />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/employee/history"
            element={
              <ProtectedRoute allowedRoles={['EMPLOYEE']}>
                <AppLayout navItems={EMPLOYEE_NAV}>
                  <TaskHistoryPage />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/employee/projects"
            element={
              <ProtectedRoute allowedRoles={['EMPLOYEE']}>
                <AppLayout navItems={EMPLOYEE_NAV}>
                  <ProjectsView />
                </AppLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/employee/profile"
            element={
              <ProtectedRoute allowedRoles={['EMPLOYEE']}>
                <AppLayout navItems={EMPLOYEE_NAV}>
                  <ProfileView />
                </AppLayout>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </StartupSplash>
    </ToastProvider>
    </ThemeProvider>
  );
}

