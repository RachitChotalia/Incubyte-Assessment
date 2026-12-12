import { Link } from 'react-router-dom';
import { CheckCircleIcon, SparklesIcon, TicketIcon } from '../components/ui/Icons.jsx';
import AuthPortalShell from '../features/auth/AuthPortalShell.jsx';
import RegisterForm from '../features/auth/RegisterForm.jsx';

export default function RegisterPage() {
  return (
    <AuthPortalShell
      eyebrow="FOYER · Join The Season"
      eyebrowIcon={SparklesIcon}
      statement="Reserve front-row passes or"
      statementAccent="stage your own programme."
      description="Choose a Customer profile to claim seats, or register as an Event Organiser to submit productions for governance approval."
      highlights={[
        {
          icon: TicketIcon,
          text: 'Instant digital theatre passes with pre-show cancellation',
          accentClass: 'text-[#F09D2B]',
        },
        {
          icon: CheckCircleIcon,
          text: 'Permanent immutable booking receipts & pricing archive',
          accentClass: 'text-[#4ADE80]',
        },
      ]}
      title="Create Account"
      subtitle="Create a customer account to discover events and book tickets."
      footer={
        <p>
          Already registered?{' '}
          <Link
            to="/login"
            className="font-semibold text-[#F09D2B] transition-colors hover:text-[#F7B14A]"
          >
            Sign In
          </Link>
        </p>
      }
    >
      <RegisterForm />
    </AuthPortalShell>
  );
}
