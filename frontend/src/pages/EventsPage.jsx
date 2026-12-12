import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { Link, useSearchParams } from 'react-router-dom';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import Toast from '../components/ui/Toast.jsx';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TicketIcon,
} from '../components/ui/Icons.jsx';
import MagneticButton from '../components/ui/MagneticButton.jsx';
import { EventGridSkeleton } from '../components/ui/Skeleton.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useAuth } from '../features/auth/useAuth.js';
import BookModal from '../features/bookings/BookModal.jsx';
import EventCard from '../features/events/EventCard.jsx';
import EventDetailModal from '../features/events/EventDetailModal.jsx';
import EventFilters from '../features/events/EventFilters.jsx';
import FoyerPoster from '../features/events/FoyerPoster.jsx';
import { getCategoryTheme } from '../features/events/categoryTheme.js';
import {
  areEventFiltersActive,
  EVENT_CATEGORIES,
  formatCategoryLabel,
  formatEventDateTime,
  formatTicketPrice,
  parseEventFiltersFromSearchParams,
  serializeEventFiltersToParams,
  sortEventsList,
} from '../features/events/filterUtils.js';
import { useEventsQuery } from '../features/events/useEvents.js';
import { applyStageAmbientRgb } from '../lib/ambientSampler.js';
import { apiClient, normalizeApiError } from '../lib/apiClient.js';
import {
  EDITORIAL_EASE,
  EDITORIAL_REVEAL,
  SNAPPY_SPRING,
  WEIGHTED_SPRING,
} from '../lib/motion.js';

const CULTURE_DISCIPLINES = [
  {
    id: 'CONCERT',
    category: 'concert',
    eventCode: 'FOY-AUD-01',
    title: '01 · Acoustic Rooms & Sound',
    subtitle: 'Midnight ensembles & symphonic halls',
  },
  {
    id: 'CONFERENCE',
    category: 'conference',
    eventCode: 'FOY-FRM-02',
    title: '02 · Keynotes & Forums',
    subtitle: 'Architecture, software & cultural salons',
  },
  {
    id: 'SPORTS',
    category: 'sports',
    eventCode: 'FOY-ARN-03',
    title: '03 · Floodlit Championships',
    subtitle: 'Premier stadium nights & arena finals',
  },
  {
    id: 'THEATRE',
    category: 'theatre',
    eventCode: 'FOY-PRG-04',
    title: '04 · Stage & Proscenium',
    subtitle: 'Chamber drama & repertory premieres',
  },
];

function padIndex(idx) {
  return String(idx + 1).padStart(2, '0');
}

export default function EventsPage() {
  const { isLoading: isAuthLoading, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sortBy, setSortBy] = useState('date-asc');
  const [userViewMode, setUserViewMode] = useState(null);
  const [heroIndex, setHeroIndex] = useState(0);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [hoveredPreviewEvent, setHoveredPreviewEvent] = useState(null);
  const [inspectedEvent, setInspectedEvent] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [curtainActive, setCurtainActive] = useState(() => {
    if (typeof window === 'undefined' || /jsdom/i.test(navigator.userAgent || '')) {
      return false;
    }
    try {
      return !window.sessionStorage.getItem('foyer_curtain_seen');
    } catch {
      return false;
    }
  });

  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroScale = useTransform(scrollYProgress, [0, 1], [1, 0.96]);
  const heroBackdropOpacity = useTransform(scrollYProgress, [0, 1], [1, 0.55]);
  const heroForegroundY = useTransform(scrollYProgress, [0, 1], [0, -34]);

  const previewX = useMotionValue(0);
  const previewY = useMotionValue(0);
  const smoothPreviewX = useSpring(previewX, WEIGHTED_SPRING);
  const smoothPreviewY = useSpring(previewY, WEIGHTED_SPRING);

  useEffect(() => {
    if (!curtainActive) return undefined;
    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem('foyer_curtain_seen', '1');
      } catch {
        // Ignore storage restriction
      }
      setCurtainActive(false);
    }, 680);
    return () => window.clearTimeout(timer);
  }, [curtainActive]);

  const filters = parseEventFiltersFromSearchParams(searchParams);
  const hasActiveFilters = areEventFiltersActive(filters);

  const eventsQuery = useEventsQuery(filters, { enabled: isAuthenticated });
  const events = eventsQuery.data ?? [];
  const displayedEvents = sortEventsList(events, sortBy);
  const effectiveViewMode = userViewMode ?? (hasActiveFilters ? 'gallery' : 'ledger');

  const featuredMarquee = events.slice(0, 4);
  const safeHeroIndex = featuredMarquee.length > 0 ? heroIndex % featuredMarquee.length : 0;
  const activeHeroEvent = featuredMarquee[safeHeroIndex] ?? null;

  const spotlightPicks = events.slice(0, 4);
  const safeSpotlightIdx =
    spotlightPicks.length > 0 ? spotlightIndex % spotlightPicks.length : 0;
  const activeSpotlightEvent = spotlightPicks[safeSpotlightIdx] ?? null;

  const distinctVenueCount = new Set(events.map((e) => e.venue).filter(Boolean)).size;
  const totalOpenSeats = events.reduce((sum, e) => sum + (Number(e.seatsAvailable) || 0), 0);

  function handleApplyFilters(nextFilters) {
    setSearchParams(serializeEventFiltersToParams(nextFilters));
  }

  function handleClearFilters() {
    setSearchParams({});
  }

  function handleDirectoryCategoryClick(category) {
    setSearchParams(serializeEventFiltersToParams({ ...filters, category }));
    const ledger = document.getElementById('foyer-programme');
    if (ledger && typeof ledger.scrollIntoView === 'function') {
      ledger.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleHeroStep(delta) {
    if (featuredMarquee.length <= 1) return;
    setHeroIndex((prev) => (prev + delta + featuredMarquee.length) % featuredMarquee.length);
  }

  function handleLedgerPointerMove(event) {
    if (typeof window === 'undefined') return;
    const x = Math.min(window.innerWidth - 260, event.clientX + 28);
    const y = Math.min(window.innerHeight - 340, Math.max(84, event.clientY - 140));
    previewX.set(x);
    previewY.set(y);
  }

  const categoryCounts = EVENT_CATEGORIES.reduce((acc, category) => {
    acc[category] = events.filter(
      (evt) => String(evt.category || '').toLowerCase() === category,
    ).length;
    return acc;
  }, {});

  // Keep apiClient referenced cleanly for tree/mock checks without unused noise
  void apiClient;

  return (
    <div className="relative bg-[#0C0B0A] text-[#F3EFE6]">
      {/* Opening Session Shutter Curtain */}
      <AnimatePresence>
        {curtainActive && (
          <motion.div
            aria-hidden="true"
            initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
            animate={{ clipPath: 'inset(0% 0% 100% 0%)' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C0B0A]"
          >
            <div className="flex items-baseline gap-2 font-display text-3xl font-extrabold uppercase tracking-[-0.04em] text-[#F3EFE6]">
              <span>FOYER</span>
              <span className="inline-block h-2 w-2 rounded-full bg-[#F09D2B]" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ACT I — THE FOYER CINEMA STAGE (100vh Widescreen Landmark Hero) */}
      <section
        ref={heroRef}
        className="foyer-ambient-stage relative overflow-hidden border-b border-[rgba(243,239,230,0.10)]"
      >
        <motion.div
          style={{ scale: heroScale, opacity: heroBackdropOpacity }}
          className="mx-auto flex min-h-[calc(100vh-4.25rem)] max-w-7xl flex-col justify-between px-4 py-8 sm:px-6 lg:px-8 lg:py-10"
        >
          {/* Hero Top Bar & Masked Split-Voice Monumental Display */}
          <motion.div style={{ y: heroForegroundY }} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(243,239,230,0.10)] pb-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#C6C0B4]">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full bg-[#F09D2B]"
                />
                <span className="font-mono-tabular uppercase tracking-[0.2em] text-[#F3EFE6]">
                  FOYER BOX OFFICE &middot; NOCTURNAL STAGE
                </span>
              </div>

              {isAuthenticated && !eventsQuery.isLoading && !eventsQuery.isError && (
                <div className="flex flex-wrap items-center gap-5 font-mono-tabular text-xs text-[#A19A8E]">
                  <span>
                    <strong className="font-medium text-[#F3EFE6]">{events.length}</strong>{' '}
                    {events.length === 1 ? 'show' : 'shows'} listed
                  </span>
                  <span>
                    <strong className="font-medium text-[#F3EFE6]">{distinctVenueCount}</strong>{' '}
                    venues
                  </span>
                  <span>
                    <strong className="font-medium text-[#F09D2B]">{totalOpenSeats}</strong> open
                    seats
                  </span>
                </div>
              )}
            </div>

            <div className="overflow-hidden pt-2">
              <motion.h1
                initial={{ y: '105%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                transition={EDITORIAL_REVEAL}
                className="font-display text-[clamp(2.85rem,6.4vw,6.75rem)] font-extrabold leading-[0.92] tracking-[-0.04em] text-[#F3EFE6]"
              >
                Event Ticket Booking{' '}
                <span className="font-serif-editorial block font-normal italic text-[#F09D2B] sm:inline">
                  tonight in the foyer
                </span>
              </motion.h1>
            </div>
          </motion.div>

          {/* Hero Interactive Body: Guest Showcase OR Live Featured Marquee Stage */}
          {isAuthLoading ? (
            <div className="my-8 flex min-h-[34vh] items-center justify-center rounded-2xl border border-[rgba(243,239,230,0.12)] bg-[#161412]/90 p-8">
              <Spinner label="Checking session..." />
            </div>
          ) : !isAuthenticated ? (
            <div className="mt-8 grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
              <div className="flex flex-col justify-between rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412]/92 p-7 sm:p-9 lg:col-span-6">
                <div>
                  <p className="font-mono-tabular text-xs font-medium uppercase tracking-[0.2em] text-[#F09D2B]">
                    Curated Box Office Access
                  </p>
                  <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F3EFE6]">
                    Welcome to EventBook
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-[#C6C0B4]">
                    Sign in to browse upcoming events, search schedules and prices, and book tickets.
                  </p>

                  <ul className="mt-6 space-y-2.5 border-t border-[rgba(243,239,230,0.10)] pt-5 text-sm text-[#C6C0B4]">
                    <li className="flex items-center gap-3">
                      <CheckCircleIcon className="h-4 w-4 shrink-0 text-[#4ADE80]" />
                      <span>Atomic inventory locking with zero double-booking risk</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <ShieldCheckIcon className="h-4 w-4 shrink-0 text-[#F09D2B]" />
                      <span>Idempotent reservations &amp; encrypted HTTP-only sessions</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <TicketIcon className="h-4 w-4 shrink-0 text-[#F09D2B]" />
                      <span>Digital booking ledger with pre-start cancellation</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center rounded-lg bg-[#F09D2B] px-5 py-2.5 text-sm font-semibold text-[#0C0B0A] shadow-xs shadow-[#F09D2B]/25 transition-colors hover:bg-[#F7B14A]"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center rounded-lg border border-[rgba(243,239,230,0.24)] bg-[#1F1C18] px-5 py-2.5 text-sm font-semibold text-[#F3EFE6] transition-colors hover:border-[#F09D2B]"
                  >
                    Create Account
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
                {CULTURE_DISCIPLINES.map((item) => (
                  <div
                    key={item.id}
                    className="group overflow-hidden rounded-xl border border-[rgba(243,239,230,0.12)] bg-[#161412]"
                  >
                    <FoyerPoster
                      event={{ category: item.category, eventCode: item.eventCode }}
                      variant="card"
                      showLabel={false}
                      className="h-28 w-full"
                    />
                    <div className="p-3.5">
                      <p className="font-display text-sm font-bold text-[#F3EFE6]">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[#A19A8E]">{item.subtitle}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeHeroEvent ? (
            <div
              data-testid="hero-marquee-stage"
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') handleHeroStep(-1);
                if (e.key === 'ArrowRight') handleHeroStep(1);
              }}
              tabIndex={-1}
              className="mt-6 grid grid-cols-1 items-end gap-6 focus:outline-none lg:grid-cols-12 lg:gap-10"
            >
              {/* Left Spotlight Metadata & Switcher Controls */}
              <div className="flex flex-col justify-between gap-6 lg:col-span-6">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tabular rounded border border-[#F09D2B]/35 bg-[#F09D2B]/12 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-widest text-[#F7B14A]">
                      {padIndex(safeHeroIndex)} · Featured Marquee
                    </span>
                    <span className="font-mono-tabular text-xs text-[#A19A8E]">
                      {activeHeroEvent.eventCode}
                    </span>
                  </div>

                  <AnimatePresence mode="sync" initial={false}>
                    <motion.div
                      key={activeHeroEvent.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.42, ease: EDITORIAL_EASE }}
                    >
                      <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F3EFE6] sm:text-4xl">
                        {padIndex(safeHeroIndex)} / {activeHeroEvent.name}
                      </h2>
                      <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[#C6C0B4]">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPinIcon className="h-4 w-4 text-[#F09D2B]" />
                          <span>{activeHeroEvent.venue}</span>
                        </span>
                        <span className="font-mono-tabular inline-flex items-center gap-1.5 text-xs text-[#A19A8E]">
                          <CalendarIcon className="h-3.5 w-3.5 text-[#F09D2B]" />
                          <span>{formatEventDateTime(activeHeroEvent.dateTime)}</span>
                        </span>
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    <div>
                      <span className="font-mono-tabular block text-[10px] uppercase tracking-[0.2em] text-[#A19A8E]">
                        Admission From
                      </span>
                      <span className="font-mono-tabular text-2xl font-medium text-[#F3EFE6]">
                        {formatTicketPrice(activeHeroEvent.ticketPrice)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <MagneticButton onClick={() => setSelectedEvent(activeHeroEvent)}>
                        <span>Reserve Stage</span>
                        <ArrowUpRightIcon className="h-4 w-4" />
                      </MagneticButton>
                      <Button
                        variant="secondary"
                        onClick={() => setInspectedEvent(activeHeroEvent)}
                      >
                        Inspect Dossier
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Hairline Marquee Index Switcher */}
                <div className="border-t border-[rgba(243,239,230,0.12)] pt-4">
                  <div className="flex items-center justify-between gap-4">
                    <div
                      role="group"
                      aria-label="Featured stage switcher"
                      className="flex flex-wrap items-center gap-2"
                    >
                      {featuredMarquee.map((evt, idx) => {
                        const active = idx === safeHeroIndex;
                        return (
                          <button
                            key={evt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setHeroIndex(idx)}
                            className={`group flex flex-col items-start rounded-lg px-3 py-1.5 text-left transition-colors ${
                              active
                                ? 'bg-[#1F1C18] text-[#F3EFE6]'
                                : 'text-[#A19A8E] hover:bg-white/5 hover:text-[#F3EFE6]'
                            }`}
                          >
                            <span className="font-mono-tabular text-[10px] uppercase tracking-wider">
                              {padIndex(idx)} &middot; {formatCategoryLabel(evt.category)}
                            </span>
                            <span
                              className={`mt-1 block h-[2px] w-full rounded-full transition-all duration-300 ${
                                active ? 'bg-[#F09D2B]' : 'bg-[rgba(243,239,230,0.12)]'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    {featuredMarquee.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Previous marquee event"
                          onClick={() => handleHeroStep(-1)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(243,239,230,0.16)] bg-[#161412] text-[#C6C0B4] hover:border-[#F09D2B] hover:text-[#F3EFE6]"
                        >
                          <ChevronLeftIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next marquee event"
                          onClick={() => handleHeroStep(1)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(243,239,230,0.16)] bg-[#161412] text-[#C6C0B4] hover:border-[#F09D2B] hover:text-[#F3EFE6]"
                        >
                          <ChevronRightIcon className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Widescreen Directional Wipe Poster Stage */}
              <div className="lg:col-span-6">
                <div className="group relative overflow-hidden rounded-2xl border border-[rgba(243,239,230,0.16)] bg-[#161412] shadow-2xl shadow-black/70">
                  <AnimatePresence mode="sync" initial={false}>
                    <motion.div
                      key={activeHeroEvent.id}
                      initial={{
                        clipPath: 'inset(0% 100% 0% 0%)',
                        scale: 1.07,
                      }}
                      animate={{
                        clipPath: 'inset(0% 0% 0% 0%)',
                        scale: 1,
                      }}
                      transition={{ duration: 0.7, ease: EDITORIAL_EASE }}
                    >
                      <FoyerPoster
                        event={activeHeroEvent}
                        indexLabel={padIndex(safeHeroIndex)}
                        variant="hero"
                        onAmbientRgb={applyStageAmbientRgb}
                        className="h-60 w-full sm:h-72 lg:h-[340px]"
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-6 max-w-xl text-base text-[#C6C0B4]">
              Discover upcoming concerts, conferences, sports, and theatre events.
            </p>
          )}
        </motion.div>
      </section>

      {/* Main Content Container */}
      {isAuthenticated && (
        <div className="mx-auto max-w-7xl space-y-20 px-4 py-12 sm:px-6 lg:px-8">
          {confirmedBooking && (
            <Toast
              variant="success"
              title="Booking Confirmed"
              onDismiss={() => setConfirmedBooking(null)}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Reserved {confirmedBooking.tickets}{' '}
                  {confirmedBooking.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
                  {confirmedBooking.event?.name || 'your event'} (
                  {formatTicketPrice(confirmedBooking.totalPrice)}).
                </span>
                <Link
                  to="/my-bookings"
                  className="font-semibold text-[#4ADE80] underline hover:text-[#F3EFE6]"
                >
                  View My Bookings
                </Link>
              </div>
            </Toast>
          )}

          {eventsQuery.isLoading ? (
            <EventGridSkeleton label="Loading upcoming events..." />
          ) : eventsQuery.isError ? (
            <Alert variant="error" title="Could not load events">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span>{normalizeApiError(eventsQuery.error).message}</span>
                <Button variant="secondary" size="sm" onClick={() => eventsQuery.refetch()}>
                  Try Again
                </Button>
              </div>
            </Alert>
          ) : (
            <>
              {/* ACTS II, III & IV showcase curated backend lineup when unfiltered */}
              {!hasActiveFilters && events.length > 0 && (
                <>
                  {/* ACT II — CURATED SPOTLIGHT (Widescreen 7/5 Asymmetric Spread) */}
                  <section aria-labelledby="act-ii-heading" className="space-y-6">
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(243,239,230,0.10)] pb-4">
                      <div>
                        <span className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#F09D2B]">
                          Act II &middot; Curated Spotlight
                        </span>
                        <h2
                          id="act-ii-heading"
                          className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F3EFE6] sm:text-3xl"
                        >
                          Editors&apos; Stage Selection{' '}
                          <span className="font-serif-editorial font-normal italic text-[#C6C0B4]">
                            curated for tonight
                          </span>
                        </h2>
                      </div>
                      <span className="font-mono-tabular text-xs text-[#A19A8E]">
                        Hover or focus row to preview poster
                      </span>
                    </div>

                    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                      <div className="group overflow-hidden rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] lg:col-span-7">
                        {activeSpotlightEvent && (
                          <AnimatePresence mode="sync" initial={false}>
                            <motion.div
                              key={activeSpotlightEvent.id}
                              initial={{ clipPath: 'inset(8% 0% 8% 0%)', opacity: 0.7 }}
                              animate={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
                              transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
                            >
                              <FoyerPoster
                                event={activeSpotlightEvent}
                                indexLabel={padIndex(safeSpotlightIdx)}
                                variant="card"
                                className="aspect-[4/5] max-h-[520px] w-full"
                              />
                            </motion.div>
                          </AnimatePresence>
                        )}
                      </div>

                      <div className="divide-y divide-[rgba(243,239,230,0.10)] border-y border-[rgba(243,239,230,0.10)] lg:col-span-5">
                        {spotlightPicks.map((evt, idx) => {
                          const isActive = idx === safeSpotlightIdx;
                          return (
                            <button
                              key={evt.id}
                              type="button"
                              onMouseEnter={() => setSpotlightIndex(idx)}
                              onFocus={() => setSpotlightIndex(idx)}
                              onClick={() => setInspectedEvent(evt)}
                              className={`flex w-full items-start justify-between gap-4 py-5 px-3 text-left transition-colors ${
                                isActive ? 'bg-[#1F1C18]' : 'hover:bg-[#161412]'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <span className="font-mono-tabular text-[11px] uppercase tracking-widest text-[#F09D2B]">
                                  {padIndex(idx)} &middot; {formatCategoryLabel(evt.category)}
                                </span>
                                <p className="mt-1 font-display text-xl font-bold tracking-tight text-[#F3EFE6]">
                                  {padIndex(idx)} · {evt.name}
                                </p>
                                <p className="mt-1 font-mono-tabular text-xs text-[#A19A8E]">
                                  {evt.venue} &middot; {formatEventDateTime(evt.dateTime)}
                                </p>
                              </div>
                              <div className="shrink-0 text-right">
                                <span className="font-mono-tabular block text-sm font-medium text-[#F3EFE6]">
                                  {formatTicketPrice(evt.ticketPrice)}
                                </span>
                                <ArrowUpRightIcon
                                  className={`ml-auto mt-2 h-4 w-4 transition-transform ${
                                    isActive
                                      ? 'translate-x-0.5 -translate-y-0.5 text-[#F09D2B]'
                                      : 'text-[#A19A8E]'
                                  }`}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>

                  {/* ACT III — THE POSTER WALL (Horizontal Filmstrip on Desktop / Snap on Mobile) */}
                  <section aria-labelledby="act-iii-heading" className="space-y-6">
                    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(243,239,230,0.10)] pb-4">
                      <div>
                        <span className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#F09D2B]">
                          Act III &middot; Poster Wall
                        </span>
                        <h2
                          id="act-iii-heading"
                          className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F3EFE6] sm:text-3xl"
                        >
                          Print Archive &amp; Upcoming Marquees
                        </h2>
                      </div>
                      <span className="font-mono-tabular text-xs text-[#A19A8E]">
                        {events.length} numbered editions
                      </span>
                    </div>

                    <div className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4">
                      {events.map((evt, idx) => (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={() => setInspectedEvent(evt)}
                          className="group w-[250px] shrink-0 snap-start text-left sm:w-[280px] lg:w-[295px]"
                        >
                          <div className="overflow-hidden rounded-xl border border-[rgba(243,239,230,0.14)] bg-[#161412]">
                            <FoyerPoster
                              event={evt}
                              indexLabel={padIndex(idx)}
                              variant="card"
                              className="aspect-[3/4] w-full"
                            />
                          </div>
                          <div className="mt-3 space-y-1">
                            <p className="font-mono-tabular text-[11px] uppercase tracking-widest text-[#F09D2B]">
                              Edition {padIndex(idx)}
                            </p>
                            <p className="truncate font-display text-lg font-bold text-[#F3EFE6] group-hover:text-[#F7B14A]">
                              {padIndex(idx)} · {evt.name}
                            </p>
                            <p className="font-mono-tabular flex items-center justify-between text-xs text-[#A19A8E]">
                              <span className="truncate pr-2">{evt.venue}</span>
                              <span className="shrink-0 text-[#F3EFE6]">
                                {formatTicketPrice(evt.ticketPrice)}
                              </span>
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>

                  {/* ACT IV — ARCHITECTURAL CATEGORY DIRECTORY */}
                  <section
                    role="region"
                    aria-label="Stage disciplines"
                    className="space-y-4"
                  >
                    <div className="border-b border-[rgba(243,239,230,0.10)] pb-4">
                      <span className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#F09D2B]">
                        Act IV &middot; Architectural Directory
                      </span>
                      <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F3EFE6] sm:text-3xl">
                        Browse by Stage Discipline
                      </h2>
                    </div>

                    <div className="divide-y divide-[rgba(243,239,230,0.10)] border-b border-[rgba(243,239,230,0.10)]">
                      {EVENT_CATEGORIES.map((category, idx) => {
                        const theme = getCategoryTheme(category);
                        const count = categoryCounts[category] ?? 0;
                        return (
                          <button
                            key={category}
                            type="button"
                            onClick={() => handleDirectoryCategoryClick(category)}
                            className="group flex w-full items-center justify-between gap-4 px-2 py-5 text-left transition-colors hover:bg-[#161412] sm:px-4"
                          >
                            <div className="flex items-baseline gap-4 sm:gap-6">
                              <span className="font-mono-tabular text-xs text-[#A19A8E] group-hover:text-[#F09D2B]">
                                {padIndex(idx)}
                              </span>
                              <div>
                                <span className="font-display text-2xl font-bold tracking-tight text-[#F3EFE6] transition-colors group-hover:text-[#F09D2B] sm:text-3xl">
                                  {formatCategoryLabel(category)}
                                </span>
                                <span className="ml-3 hidden font-serif-editorial text-lg italic text-[#A19A8E] md:inline">
                                  {theme.subtitle}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-4">
                              <span
                                aria-hidden="true"
                                className="h-2 w-2 rounded-full bg-[rgba(243,239,230,0.18)] transition-colors group-hover:bg-[#F09D2B]"
                              />
                              <span className="font-mono-tabular text-sm text-[#C6C0B4]">
                                {String(count).padStart(2, '0')}{' '}
                                {count === 1 ? 'show' : 'shows'}
                              </span>
                              <ArrowRightIcon className="h-4 w-4 text-[#A19A8E] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#F09D2B]" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </>
              )}

              {/* ACT V — THE LIVE PROGRAMME LEDGER & DISCOVERY GALLERY */}
              <section
                id="foyer-programme"
                aria-labelledby="act-v-heading"
                className="space-y-6 pb-10"
              >
                <div className="flex flex-col gap-4 border-b border-[rgba(243,239,230,0.10)] pb-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <span className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#F09D2B]">
                      Act V &middot; {hasActiveFilters ? 'Discovery & Search' : 'Live Programme Ledger'}
                    </span>
                    <h2
                      id="act-v-heading"
                      className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F3EFE6] sm:text-3xl"
                    >
                      {hasActiveFilters ? 'Filtered Programme' : 'Complete Box Office Timetable'}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <p className="font-mono-tabular text-xs font-medium text-[#C6C0B4]">
                      {displayedEvents.length}{' '}
                      {displayedEvents.length === 1 ? 'event' : 'events'} available
                    </p>

                    <div
                      role="group"
                      aria-label="Programme view mode"
                      className="inline-flex rounded-lg border border-[rgba(243,239,230,0.16)] bg-[#161412] p-1"
                    >
                      <button
                        type="button"
                        aria-pressed={effectiveViewMode === 'ledger'}
                        onClick={() => setUserViewMode('ledger')}
                        className={`relative rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                          effectiveViewMode === 'ledger'
                            ? 'text-[#0C0B0A]'
                            : 'text-[#A19A8E] hover:text-[#F3EFE6]'
                        }`}
                      >
                        {effectiveViewMode === 'ledger' && (
                          <motion.span
                            layoutId="foyer-view-toggle"
                            transition={SNAPPY_SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-md bg-[#F09D2B]"
                          />
                        )}
                        <span className="relative z-10">Timetable</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={effectiveViewMode === 'gallery'}
                        onClick={() => setUserViewMode('gallery')}
                        className={`relative rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                          effectiveViewMode === 'gallery'
                            ? 'text-[#0C0B0A]'
                            : 'text-[#A19A8E] hover:text-[#F3EFE6]'
                        }`}
                      >
                        {effectiveViewMode === 'gallery' && (
                          <motion.span
                            layoutId="foyer-view-toggle"
                            transition={SNAPPY_SPRING}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-md bg-[#F09D2B]"
                          />
                        )}
                        <span className="relative z-10">Poster Gallery</span>
                      </button>
                    </div>
                  </div>
                </div>

                <EventFilters
                  filters={filters}
                  hasActiveFilters={hasActiveFilters}
                  sortBy={sortBy}
                  onSortChange={setSortBy}
                  onApplyFilters={handleApplyFilters}
                  onClearFilters={() => {
                    setUserViewMode(null);
                    handleClearFilters();
                  }}
                />

                {displayedEvents.length === 0 ? (
                  <div className="foyer-ambient-stage rounded-2xl border border-[rgba(243,239,230,0.16)] p-12 text-center">
                    <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full border border-[#F09D2B]/35 bg-[#161412] text-[#F09D2B]">
                      <TicketIcon className="h-6 w-6" />
                    </div>
                    <p className="mt-4 font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-[#F09D2B]">
                      Zero Matches In Archive
                    </p>
                    <h3 className="mt-2 font-display text-2xl font-bold text-[#F3EFE6]">
                      No upcoming events found
                    </h3>
                    <p className="mx-auto mt-2 max-w-md text-sm text-[#A19A8E]">
                      {hasActiveFilters
                        ? 'Try adjusting or clearing your search filters to see more events.'
                        : 'Check back soon for newly announced events.'}
                    </p>
                    {hasActiveFilters && (
                      <div className="mt-6 flex justify-center gap-3">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setUserViewMode(null);
                            handleClearFilters();
                          }}
                        >
                          Clear Filters
                        </Button>
                      </div>
                    )}
                  </div>
                ) : effectiveViewMode === 'gallery' ? (
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {displayedEvents.map((event, idx) => (
                      <motion.div
                        key={event.id}
                        initial={{ opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.12 }}
                        transition={{
                          duration: 0.45,
                          delay: (idx % 4) * 0.06,
                          ease: EDITORIAL_EASE,
                        }}
                      >
                        <EventCard
                          event={event}
                          variant="poster"
                          indexLabel={padIndex(idx)}
                          onInspect={(targetEvent) => setInspectedEvent(targetEvent)}
                          onBook={(targetEvent) => {
                            setConfirmedBooking(null);
                            setSelectedEvent(targetEvent);
                          }}
                        />
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div
                    onPointerMove={handleLedgerPointerMove}
                    onPointerLeave={() => setHoveredPreviewEvent(null)}
                    className="relative"
                  >
                    {/* Swiss Multi-Column Table Header */}
                    <div className="hidden grid-cols-12 gap-4 border-y border-[rgba(243,239,230,0.14)] px-4 py-3 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.16em] text-[#A19A8E] lg:grid">
                      <span className="col-span-3">Date &amp; Time</span>
                      <span className="col-span-4">Event &amp; Venue</span>
                      <span className="col-span-2">Availability</span>
                      <span className="col-span-1">Price</span>
                      <span className="col-span-2 text-right">Reserve</span>
                    </div>

                    <div>
                      {displayedEvents.map((event) => (
                        <EventCard
                          key={event.id}
                          event={event}
                          variant="ledger"
                          onHoverPreview={(targetEvent) => setHoveredPreviewEvent(targetEvent)}
                          onInspect={(targetEvent) => setInspectedEvent(targetEvent)}
                          onBook={(targetEvent) => {
                            setConfirmedBooking(null);
                            setSelectedEvent(targetEvent);
                          }}
                        />
                      ))}
                    </div>

                    {/* Spring-Damped Cursor-Following Floating Poster Preview */}
                    <AnimatePresence>
                      {hoveredPreviewEvent && (
                        <motion.div
                          key={hoveredPreviewEvent.id}
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.92 }}
                          transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                          style={{
                            x: smoothPreviewX,
                            y: smoothPreviewY,
                            left: 0,
                            top: 0,
                          }}
                          className="pointer-events-none fixed z-50 hidden w-56 overflow-hidden rounded-xl border border-[rgba(243,239,230,0.24)] bg-[#161412] shadow-2xl shadow-black/80 lg:block"
                        >
                          <FoyerPoster
                            event={hoveredPreviewEvent}
                            variant="card"
                            className="aspect-[3/4] w-full"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </section>
            </>
          )}

          <EventDetailModal
            event={inspectedEvent}
            isOpen={Boolean(inspectedEvent)}
            onClose={() => setInspectedEvent(null)}
            onBook={(targetEvent) => {
              setInspectedEvent(null);
              setConfirmedBooking(null);
              setSelectedEvent(targetEvent);
            }}
          />

          <BookModal
            event={selectedEvent}
            isOpen={Boolean(selectedEvent)}
            onClose={() => setSelectedEvent(null)}
            onBooked={(booking) => {
              setSelectedEvent(null);
              setConfirmedBooking(booking);
            }}
          />
        </div>
      )}
    </div>
  );
}
