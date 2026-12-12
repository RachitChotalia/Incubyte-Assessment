import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useLogoutMutation } from '../../features/auth/useAuth.js';
import { SNAPPY_SPRING } from '../../lib/motion.js';
import { LogOutIcon, MenuIcon, SearchIcon, XIcon } from '../ui/Icons.jsx';

function formatRoleLabel(role) {
  if (role === 'MASTER_ADMIN') return 'Master Admin';
  if (role === 'ADMIN') return 'Admin';
  if (role === 'ORGANISER') return 'Organiser';
  return 'Member';
}

function DesktopNavItem({ to, end = false, children }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `relative px-3 py-2 text-sm font-medium transition-colors ${
          isActive ? 'text-[#F3EFE6]' : 'text-[#A19A8E] hover:text-[#F3EFE6]'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span>{children}</span>
          {isActive && (
            <motion.span
              layoutId="foyer-nav-underline"
              transition={SNAPPY_SPRING}
              aria-hidden="true"
              className="absolute inset-x-3 bottom-0.5 h-[2px] rounded-full bg-[#F09D2B]"
            />
          )}
        </>
      )}
    </NavLink>
  );
}

function mobileNavLinkClasses({ isActive }) {
  return `block rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-[#F09D2B]/14 text-[#F7B14A] border border-[#F09D2B]/30'
      : 'text-[#C6C0B4] hover:bg-white/6 hover:text-[#F3EFE6]'
  }`;
}

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, isOrganiser } = useAuth();
  const logoutMutation = useLogoutMutation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 20);
    }
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    function handleShortcut(event) {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) {
        return;
      }
      if (event.key === '/' || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
        const searchEl = document.getElementById('filter-q');
        if (searchEl) {
          event.preventDefault();
          searchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          searchEl.focus();
        }
      }
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  function handleQuickSearch() {
    const searchEl = document.getElementById('filter-q');
    if (searchEl) {
      searchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchEl.focus();
    } else {
      navigate('/');
    }
  }

  function handleLogout() {
    const redirectPath = isAdmin ? '/admin/login' : '/login';
    closeMobileMenu();
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        navigate(redirectPath, { replace: true });
      },
    });
  }

  const userInitial = (user?.name || user?.email || 'U').trim().charAt(0).toUpperCase();
  const isTransparentHeroHeader = pathname === '/' && !scrolled;

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-300 ${
        isTransparentHeroHeader
          ? 'border-b border-transparent bg-[#0C0B0A]/65 backdrop-blur-md'
          : 'border-b border-[rgba(243,239,230,0.10)] bg-[rgba(12,11,10,0.85)] backdrop-blur-md'
      }`}
    >
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8"
      >
        <div className="flex items-center gap-8">
          <Link
            to="/"
            onClick={closeMobileMenu}
            className="inline-flex items-baseline gap-1 font-display text-xl font-extrabold uppercase tracking-[-0.04em] text-[#F3EFE6]"
          >
            <span>FOYER</span>
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[#F09D2B]"
            />
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            <DesktopNavItem to="/" end>
              Events
            </DesktopNavItem>
            {isAuthenticated && (
              <DesktopNavItem to="/my-bookings">My Bookings</DesktopNavItem>
            )}
            {isOrganiser && (
              <DesktopNavItem to="/organiser">Organiser</DesktopNavItem>
            )}
            {isAdmin && (
              <DesktopNavItem to="/admin">Admin</DesktopNavItem>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {isAuthenticated && (
            <button
              type="button"
              onClick={handleQuickSearch}
              aria-label="Quick search"
              className="hidden items-center gap-2 rounded-lg border border-[rgba(243,239,230,0.14)] bg-[#161412] px-2.5 py-1.5 text-xs text-[#A19A8E] transition-colors hover:border-[rgba(243,239,230,0.3)] hover:text-[#F3EFE6] lg:inline-flex"
            >
              <SearchIcon className="h-3.5 w-3.5" />
              <span>Find shows</span>
              <kbd className="font-mono-tabular rounded border border-[rgba(243,239,230,0.16)] bg-[#0C0B0A] px-1.5 py-0.5 text-[10px] text-[#C6C0B4]">
                /
              </kbd>
            </button>
          )}

          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated ? (
              <>
                <div className="flex items-center gap-2.5 rounded-full border border-[rgba(243,239,230,0.14)] bg-[#161412] py-1 pl-1.5 pr-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F09D2B] text-xs font-bold text-[#0C0B0A]"
                  >
                    {userInitial}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="max-w-[130px] truncate font-semibold text-[#F3EFE6]">
                      {user?.name}
                    </span>
                    <span className="font-mono-tabular rounded border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#A19A8E]">
                      {formatRoleLabel(user?.role)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={logoutMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(243,239,230,0.18)] bg-transparent px-3 py-1.5 text-xs font-semibold text-[#F3EFE6] transition-colors hover:border-[rgba(243,239,230,0.4)] hover:bg-white/6 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <LogOutIcon className="h-3.5 w-3.5 text-[#A19A8E]" />
                  <span>{logoutMutation.isPending ? 'Signing Out...' : 'Sign Out'}</span>
                </button>
              </>
            ) : (
              <>
                <DesktopNavItem to="/login">Sign In</DesktopNavItem>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center rounded-lg bg-[#F09D2B] px-3.5 py-1.5 text-sm font-semibold text-[#0C0B0A] shadow-xs shadow-[#F09D2B]/20 transition-colors hover:bg-[#F7B14A]"
                >
                  Create Account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[rgba(243,239,230,0.18)] bg-[#161412] text-[#F3EFE6] transition-colors hover:bg-[#1F1C18] md:hidden"
          >
            {mobileMenuOpen ? <XIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <div
          id="mobile-navigation"
          role="region"
          aria-label="Mobile navigation"
          className="border-t border-[rgba(243,239,230,0.10)] bg-[#161412] px-4 py-4 shadow-2xl md:hidden"
        >
          <div className="space-y-1">
            <NavLink to="/" end onClick={closeMobileMenu} className={mobileNavLinkClasses}>
              Events
            </NavLink>
            {isAuthenticated && (
              <NavLink to="/my-bookings" onClick={closeMobileMenu} className={mobileNavLinkClasses}>
                My Bookings
              </NavLink>
            )}
            {isOrganiser && (
              <NavLink to="/organiser" onClick={closeMobileMenu} className={mobileNavLinkClasses}>
                Organiser
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" onClick={closeMobileMenu} className={mobileNavLinkClasses}>
                Admin
              </NavLink>
            )}
          </div>

          <div className="mt-4 border-t border-[rgba(243,239,230,0.10)] pt-4">
            {isAuthenticated ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-xl border border-[rgba(243,239,230,0.12)] bg-[#1F1C18] p-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F09D2B] text-xs font-bold text-[#0C0B0A]"
                  >
                    {userInitial}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#F3EFE6]">{user?.name}</p>
                    <p className="truncate font-mono-tabular text-xs text-[#A19A8E]">
                      {formatRoleLabel(user?.role)} &middot; {user?.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={logoutMutation.isPending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[rgba(243,239,230,0.18)] bg-transparent px-4 py-2 text-sm font-semibold text-[#F3EFE6] transition-colors hover:bg-white/6"
                >
                  <LogOutIcon className="h-4 w-4 text-[#A19A8E]" />
                  <span>{logoutMutation.isPending ? 'Signing Out...' : 'Sign Out'}</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/login"
                  onClick={closeMobileMenu}
                  className="inline-flex items-center justify-center rounded-lg border border-[rgba(243,239,230,0.22)] bg-[#1F1C18] px-3 py-2 text-sm font-semibold text-[#F3EFE6] hover:bg-[#2A2620]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={closeMobileMenu}
                  className="inline-flex items-center justify-center rounded-lg bg-[#F09D2B] px-3 py-2 text-sm font-semibold text-[#0C0B0A] hover:bg-[#F7B14A]"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
