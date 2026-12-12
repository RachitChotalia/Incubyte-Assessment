import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth.js';
import Spinner from '../ui/Spinner.jsx';

/**
 * Guard routes that require authentication and optional role membership.
 */
export default function ProtectedRoute({
  requireAdmin = false,
  allowedRoles,
  unauthenticatedRedirectTo = '/login',
} = {}) {
  const { user, isLoading, isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Spinner label="Checking session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={unauthenticatedRedirectTo} replace state={{ from: location }} />;
  }

  const hasRoleAccess = Array.isArray(allowedRoles)
    ? allowedRoles.includes(user?.role)
    : !requireAdmin || isAdmin;

  if (!hasRoleAccess) {
    return (
      <section className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Access Denied</h1>
        <p className="mt-2 text-sm text-slate-600">
          You do not have the required permissions to view this page.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Back to Events
        </Link>
      </section>
    );
  }

  return <Outlet />;
}
