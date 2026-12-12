import { Link } from 'react-router-dom';
import { TicketIcon } from '../components/ui/Icons.jsx';

export default function NotFoundPage() {
  return (
    <section className="mx-auto my-10 max-w-lg rounded-2xl border border-[rgba(243,239,230,0.16)] bg-[#161412] p-8 text-center shadow-2xl shadow-black/50 sm:p-10">
      <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#F09D2B]/30 bg-[#F09D2B]/12 text-[#F09D2B]">
        <TicketIcon className="h-6 w-6" />
      </div>
      <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-[0.22em] text-[#F09D2B]">
        Error 404
      </p>
      <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#F3EFE6]">
        Page Not Found
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[#C6C0B4]">
        The page you are looking for does not exist or may have been moved.
      </p>
      <div className="mt-6">
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-lg bg-[#F09D2B] px-5 py-2.5 text-sm font-semibold text-[#0C0B0A] shadow-xs shadow-[#F09D2B]/20 transition-colors hover:bg-[#F7B14A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F09D2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0B0A]"
        >
          Back to Events
        </Link>
      </div>
    </section>
  );
}
