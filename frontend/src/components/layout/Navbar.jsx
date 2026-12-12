import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth, useLogoutMutation } from '../../features/auth/useAuth.js';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';

function navLinkClass({ isActive }) {
  return `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-indigo-50 text-indigo-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;
}

export default function Navbar() {
  const { user, isLoading, isAuthenticated, isAdmin, isOrganiser } = useAuth();
  const logoutMutation = useLogoutMutation();
  const navigate = useNavigate();

  function handleSignOut() {
    const destination = isAdmin ? '/admin/login' : '/login';
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        navigate(destination, { replace: true });
      },
    });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8"
      >
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              EB
            </span>
            <span>EventBook</span>
          </Link>
          <div className="flex items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Events
            </NavLink>
            {isAuthenticated && (
              <NavLink to="/my-bookings" className={navLinkClass}>
                My Bookings
              </NavLink>
            )}
            {isAuthenticated && isOrganiser && (
              <NavLink to="/organiser" className={navLinkClass}>
                Organiser
              </NavLink>
            )}
            {isAuthenticated && isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                Admin
              </NavLink>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isLoading ? (
            <div aria-hidden="true" className="h-9 w-28 animate-pulse rounded-lg bg-slate-100" />
          ) : isAuthenticated ? (
            <>
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-sm font-medium text-slate-700">
                  {user?.name || user?.email}
                </span>
                <Badge variant={isAdmin ? 'info' : 'neutral'}>{user?.role}</Badge>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleSignOut}
                disabled={logoutMutation.isPending}
              >
                {logoutMutation.isPending ? 'Signing Out...' : 'Sign Out'}
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Create Account
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
