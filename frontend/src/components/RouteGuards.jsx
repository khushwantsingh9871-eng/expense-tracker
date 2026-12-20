import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { PageLoader } from './StateFeedback';

/**
 * Restricts routes to authenticated users, preserving the attempted URL for redirect after login.
 */
export const ProtectedRoute = () => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader label="Verifying your session..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
};

/**
 * Redirects already-authenticated users away from public auth pages to the dashboard.
 */
export const PublicRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <PageLoader label="Loading SpendWise..." />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};
