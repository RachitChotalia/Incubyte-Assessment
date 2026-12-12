import { Link } from 'react-router-dom';
import { ShieldCheckIcon } from '../components/ui/Icons.jsx';
import AuthPortalShell from '../features/auth/AuthPortalShell.jsx';
import RegisterForm from '../features/auth/RegisterForm.jsx';

export default function AdminRegisterPage() {
  return (
    <AuthPortalShell
      eyebrow="FOYER · Elevated Access"
      eyebrowIcon={ShieldCheckIcon}
      statement="Apply for platform"
      statementAccent="governance privileges."
      description="Your registration begins in a locked pending state until audited and activated directly by the Master Admin."
      disclaimer="Zero-trust default: pending admins cannot sign in or view operational routes until explicitly approved."
      deskBadge={{ icon: ShieldCheckIcon, label: 'Master Admin Approval Required' }}
      title="Request Admin Access"
      subtitle="Submit an admin registration request. You can sign in once the Master Admin approves your account."
      footer={
        <p>
          Already approved?{' '}
          <Link
            to="/admin/login"
            className="font-semibold text-[#F09D2B] transition-colors hover:text-[#F7B14A]"
          >
            Admin Portal Sign In
          </Link>
        </p>
      }
    >
      <RegisterForm isAdminPortal />
    </AuthPortalShell>
  );
}
