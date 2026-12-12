import { Link } from 'react-router-dom';
import { CheckCircleIcon, ShieldCheckIcon, TicketIcon } from '../components/ui/Icons.jsx';
import AuthPortalShell from '../features/auth/AuthPortalShell.jsx';
import LoginForm from '../features/auth/LoginForm.jsx';

export default function LoginPage() {
  return (
    <AuthPortalShell
      eyebrow="FOYER · Member Access"
      eyebrowIcon={TicketIcon}
      statement="Your box office for acoustic rooms,"
      statementAccent="keynotes & stage premieres."
      description="Sign in to explore live seat allocations, lock confirmed pricing, and access your digital pass wallet."
      highlights={[
        {
          icon: CheckCircleIcon,
          text: 'Atomic PostgreSQL seat protection against overselling',
          accentClass: 'text-[#4ADE80]',
        },
        {
          icon: ShieldCheckIcon,
          text: 'Encrypted HTTP-only session & signed CSRF guard',
          accentClass: 'text-[#F09D2B]',
        },
      ]}
      title="Sign In"
      subtitle="Sign in to view your bookings or manage upcoming events."
      footer={
        <>
          <p>
            Don&apos;t have an account?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#F09D2B] transition-colors hover:text-[#F7B14A]"
            >
              Create Account
            </Link>
          </p>
          <p className="text-xs text-[#A19A8E]">
            Administrator?{' '}
            <Link
              to="/admin/login"
              className="font-semibold text-[#C6C0B4] transition-colors hover:text-[#F09D2B]"
            >
              Sign in via Admin Portal
            </Link>
          </p>
        </>
      }
    >
      <LoginForm />
    </AuthPortalShell>
  );
}
