import { ShieldCheckIcon } from '../components/ui/Icons.jsx';
import AdminDashboard from '../features/admin/AdminDashboard.jsx';

export default function AdminPage() {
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
        <div className="relative">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-[#F09D2B]">
            <ShieldCheckIcon className="h-3.5 w-3.5" />
            <span>Operations Command Center</span>
          </div>
          <h1 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-[#F3EFE6] sm:text-4xl">
            Admin Dashboard
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#C6C0B4]">
            Manage live event inventory, replenish seat blocks, curate organiser submissions, and
            govern administrator access.
          </p>
        </div>
      </header>

      <AdminDashboard />
    </section>
  );
}
