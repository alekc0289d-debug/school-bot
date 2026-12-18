import { lazy, Suspense, memo, useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { ROLES } from './constants/roles';
import Snowfall from './components/ui/Snowfall';

const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/Register'));
const Terms = lazy(() => import('./pages/Terms'));
const QuizMiniApp = lazy(() => import('./pages/QuizMiniApp'));
const ViktorinaApp = lazy(() => import('./pages/ViktorinaApp'));
const StudentMiniApp = lazy(() => import('./pages/StudentMiniApp'));
const MafiaApp = lazy(() => import('./pages/MafiaApp'));
const TatilApp = lazy(() => import('./pages/TatilApp'));
const Layout = lazy(() => import('./components/layout/Layout'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const Students = lazy(() => import('./pages/admin/Students'));
const StudentDetail = lazy(() => import('./pages/admin/StudentDetail'));
const Grades = lazy(() => import('./pages/admin/Grades'));
const Attendance = lazy(() => import('./pages/admin/Attendance'));
const Homework = lazy(() => import('./pages/admin/Homework'));
const Payments = lazy(() => import('./pages/admin/Payments'));
const Schedule = lazy(() => import('./pages/admin/Schedule'));
const Announcements = lazy(() => import('./pages/admin/Announcements'));
const Moderation = lazy(() => import('./pages/admin/Moderation'));
const CaptchaQueue = lazy(() => import('./pages/admin/CaptchaQueue'));
const SyncLog = lazy(() => import('./pages/admin/SyncLog'));
const Rating = lazy(() => import('./pages/admin/Rating'));
const Settings = lazy(() => import('./pages/admin/Settings'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="w-12 h-12 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function NoAccess({ onLogout }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="frost-card rounded-2xl p-8 max-w-md text-center anim-pop">
        <div className="w-16 h-16 rounded-2xl bg-sky-100 flex items-center justify-center text-3xl mx-auto mb-4 animate-float-slow">
          ❄️
        </div>
        <h1 className="text-xl font-bold text-slate-800 mb-2">Ruxsat yo'q</h1>
        <p className="text-slate-500 text-sm mb-6 leading-relaxed">
          Bu akkaunt administrator emas. Firestore'da{' '}
          <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
            users/&#123;uid&#125;
          </code>{' '}
          hujjatida{' '}
          <code className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
            role: "admin"
          </code>{' '}
          bo'lishi kerak.
        </p>
        <button
          onClick={onLogout}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 text-white font-semibold hover:shadow-lg transition"
        >
          Chiqish
        </button>
      </div>
    </div>
  );
}

const ProtectedRoute = memo(function ProtectedRoute({ children }) {
  const { user, role, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-500 text-sm font-medium">❄️ Yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (role !== ROLES.ADMIN) return <NoAccess onLogout={logout} />;
  return children;
});

export default function App() {
  const location = useLocation();
  const isGameMiniApp =
    location.pathname.startsWith('/quiz-app') ||
    location.pathname.startsWith('/viktorina-app') ||
    location.pathname.startsWith('/mafia-app');

  const [snowEnabled, setSnowEnabled] = useState(() => {
    try {
      return localStorage.getItem('winter_snow') !== 'off';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const onToggle = (e) => setSnowEnabled(e.detail);
    window.addEventListener('toggle-snow', onToggle);
    return () => window.removeEventListener('toggle-snow', onToggle);
  }, []);

  return (
    <>
      <Snowfall enabled={snowEnabled && !isGameMiniApp} />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/quiz-app" element={<QuizMiniApp />} />
          <Route path="/viktorina-app" element={<ViktorinaApp />} />
          <Route path="/student-app" element={<StudentMiniApp />} />
          <Route path="/mafia-app" element={<MafiaApp />} />
          <Route path="/tatil-app" element={<TatilApp />} />

          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/students" element={<Students />} />
            <Route path="/students/:id" element={<StudentDetail />} />
            <Route path="/grades" element={<Grades />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/homework" element={<Homework />} />
            <Route path="/payments" element={<Payments />} />
            <Route path="/schedule" element={<Schedule />} />
            <Route path="/announcements" element={<Announcements />} />
            <Route path="/moderation" element={<Moderation />} />
            <Route path="/captcha" element={<CaptchaQueue />} />
            <Route path="/sync" element={<SyncLog />} />
            <Route path="/rating" element={<Rating />} />
            <Route path="/settings" element={<Settings />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </>
  );
              }
