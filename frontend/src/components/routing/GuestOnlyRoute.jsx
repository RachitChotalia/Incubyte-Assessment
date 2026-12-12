import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth.js';
import Spinner from '../ui/Spinner.jsx';

export function getSafeRedirectPath(pathname) {
  if (typeof pathname === 'string' && pathname.startsWith('/') && !pathname.startsWith('//')) {
    return pathname;
  }
  return '/';
}

/**
 * Guard guest-only routes (/login, /register) by redirecting signed-in users away.
 */
export default function GuestOnlyRoute() {
  const { isLoading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  if (isAuthenticated) {
    const target = getSafeRedirectPath(location.state?.from?.pathname);
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
