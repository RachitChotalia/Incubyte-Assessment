import { useEffect } from 'react';
import { ReactLenis, useLenis } from 'lenis/react';
import { MotionConfig, motion } from 'motion/react';
import { Outlet, useLocation } from 'react-router-dom';
import { ROUTE_TRANSITION } from '../../lib/motion.js';
import { ShieldCheckIcon, TicketIcon } from '../ui/Icons.jsx';
import Navbar from './Navbar.jsx';

function ScrollManager({ pathname }) {
  const lenis = useLenis();

  useEffect(() => {
    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
    } else if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
  }, [lenis, pathname]);

  return null;
}

function LayoutShell() {
  const { pathname } = useLocation();
  const isFullBleedStage = pathname === '/' || pathname.startsWith('/events/');

  return (
    <div className="min-h-screen flex flex-col bg-[#0C0B0A] text-[#F3EFE6]">
      <ScrollManager pathname={pathname} />
      <Navbar />
      <main
        className={
          isFullBleedStage
            ? 'w-full flex-1'
            : 'mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8'
        }
      >
        <motion.div
          key={pathname}
          initial={ROUTE_TRANSITION.initial}
          animate={ROUTE_TRANSITION.animate}
        >
          <Outlet />
        </motion.div>
      </main>
      <footer className="border-t border-[rgba(243,239,230,0.10)] bg-[#0C0B0A] text-[#A19A8E]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-7 text-xs sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 text-[#F3EFE6]">
            <TicketIcon className="h-3.5 w-3.5 text-[#F09D2B]" />
            <span className="font-display font-bold tracking-tight">FOYER</span>
            <span className="text-[#A19A8E]">&mdash; Live Experiences &amp; Box Office</span>
          </div>
          <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#A19A8E]">
            <ShieldCheckIcon className="h-3.5 w-3.5 text-[#4ADE80]" />
            <span>Atomic seat lock &middot; Verified digital tickets</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function AppLayout() {
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');

  return (
    <MotionConfig reducedMotion="user">
      {isJsdom ? (
        <LayoutShell />
      ) : (
        <ReactLenis root options={{ lerp: 0.085, smoothWheel: true, touchMultiplier: 0 }}>
          <LayoutShell />
        </ReactLenis>
      )}
    </MotionConfig>
  );
}
