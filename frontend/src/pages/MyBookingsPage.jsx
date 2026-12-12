import Badge from '../components/ui/Badge.jsx';
import { TicketIcon } from '../components/ui/Icons.jsx';
import { useAuth } from '../features/auth/useAuth.js';
import MyBookingsView from '../features/bookings/MyBookingsView.jsx';

export default function MyBookingsPage() {
  const { user } = useAuth();

  return (
    <section className="space-y-8 py-4 sm:py-6">
      <header className="relative overflow-hidden rounded-2xl border border-[rgba(243,239,230,0.14)] bg-[#161412] px-6 py-7 sm:px-8 sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(ellipse 65% 85% at 88% 15%, rgba(240, 157, 43, 0.16), transparent 65%)',
          }}
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-[#F09D2B]">
              <TicketIcon className="h-3.5 w-3.5" />
              <span>Patron Pass Wallet</span>
            </div>
            <h1 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-[#F3EFE6] sm:text-4xl">
              My Bookings
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#C6C0B4]">
              Your verified theatre passes, locked historical pricing, and pre-show cancellation
              ledger.
            </p>
          </div>

          {user && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[rgba(243,239,230,0.14)] bg-[#0C0B0A]/90 px-4 py-3 sm:shrink-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F09D2B]/35 bg-[#F09D2B]/12 font-display text-sm font-bold text-[#F09D2B]">
                {(user.name || user.email || 'F').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate font-display text-sm font-semibold text-[#F3EFE6]">
                    {user.name || 'Patron'}
                  </p>
                  <Badge variant="info" className="font-mono text-[10px]">
                    {user.role || 'CUSTOMER'}
                  </Badge>
                </div>
                <p className="truncate font-mono-tabular text-xs text-[#A19A8E]">{user.email}</p>
              </div>
            </div>
          )}
        </div>
      </header>

      <MyBookingsView />
    </section>
  );
}
