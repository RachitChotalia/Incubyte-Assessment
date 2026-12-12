import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth.js';
import { ShieldCheckIcon } from '../ui/Icons.jsx';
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
      <section className="mx-auto my-8 max-w-lg rounded-2xl border border-[#EF5350]/30 bg-[#161412] p-8 text-center shadow-2xl shadow-black/50 sm:p-10">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#EF5350]/35 bg-[#EF5350]/12 text-[#EF5350]">
          <ShieldCheckIcon className="h-6 w-6" />
        </div>
        <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#EF5350]">
          Clearance Required
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#F3EFE6]">
          Access Denied
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#C6C0B4]">
          You do not have the required permissions to view this page.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#F09D2B] px-5 py-2.5 text-sm font-semibold text-[#0C0B0A] shadow-xs shadow-[#F09D2B]/20 transition-colors hover:bg-[#F7B14A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0B0A]"
        >
          Back to Events
        </Link>
      </section>
    );
  }

  return <Outlet />;
}
