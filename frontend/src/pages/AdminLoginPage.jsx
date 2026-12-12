import { Link } from 'react-router-dom';
import { ShieldCheckIcon } from '../components/ui/Icons.jsx';
import AuthPortalShell from '../features/auth/AuthPortalShell.jsx';
import LoginForm from '../features/auth/LoginForm.jsx';

export default function AdminLoginPage() {
  return (
    <AuthPortalShell
      eyebrow="FOYER · Admin Governance"
      eyebrowIcon={ShieldCheckIcon}
      statement="Operational command &"
      statementAccent="curation oversight."
      description="Manage published event inventory, recalibrate seat allocations, and moderate incoming organiser submissions."
      disclaimer="All administrator accounts require explicit approval by the designated Master Admin before portal access is unlocked."
      deskBadge={{ icon: ShieldCheckIcon, label: 'Restricted Portal' }}
      title="Admin Portal Sign In"
      subtitle="Sign in with the Master Admin credentials or an approved Admin account."
      footer={
        <>
          <p>
            Need administrator access?{' '}
            <Link
              to="/admin/register"
              className="font-semibold text-[#F09D2B] transition-colors hover:text-[#F7B14A]"
            >
              Request Admin Access
            </Link>
          </p>
          <p className="text-xs text-[#A19A8E]">
            Customer or Organiser?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#C6C0B4] transition-colors hover:text-[#F09D2B]"
            >
              Main Sign In
            </Link>
          </p>
        </>
      }
    >
      <LoginForm isAdminPortal />
    </AuthPortalShell>
  );
}
