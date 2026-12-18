import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginScreen } from './pages/LoginScreen';
import { OpenShiftScreen } from './pages/OpenShiftScreen';
import { PosScreen } from './pages/PosScreen';
import { CloseShiftScreen } from './pages/CloseShiftScreen';
import { AdminDashboard } from './pages/AdminDashboard';

interface ErrorBoundaryState {
  error: Error | null;
}

class RouteErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
          <div role="alert" className="w-full max-w-lg rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
            <h1 className="font-display text-xl font-bold text-red-700">كاينة مشكلة في العرض</h1>
            <p className="mt-2 text-sm text-slate-700">
              حصلت مشكلة غير متوقعة. حدّث الصفحة.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 h-11 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white"
            >
              حدّث
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  allowedRoles?: ('ADMIN' | 'CASHIER')[];
}> = ({ children, allowedRoles }) => {
  const { user, activeShift, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-semibold text-slate-600">
        يتحمّل الدخول...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/pos'} replace />;
  }

  if (user.role === 'CASHIER') {
    if (window.location.pathname === '/open-shift' && activeShift) {
      return <Navigate to="/pos" replace />;
    }
    if (window.location.pathname === '/pos' && !activeShift) {
      return <Navigate to="/open-shift" replace />;
    }
  }

  return <>{children}</>;
};

const RouteFallback: React.FC = () => {
  const { user, activeShift, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  return <Navigate to={activeShift ? '/pos' : '/open-shift'} replace />;
};

export default function App() {
  return (
    <RouteErrorBoundary>
      <AuthProvider>
        <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route
          path="/open-shift"
          element={
            <ProtectedRoute>
              <OpenShiftScreen />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pos"
          element={
            <ProtectedRoute>
              <PosScreen />
            </ProtectedRoute>
          }
        />
        <Route
          path="/close-shift"
          element={
            <ProtectedRoute>
              <CloseShiftScreen />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<RouteFallback />} />
        </Routes>
      </AuthProvider>
    </RouteErrorBoundary>
  );
}
