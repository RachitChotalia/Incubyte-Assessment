import { Link } from 'react-router-dom';
import RegisterForm from '../features/auth/RegisterForm.jsx';

export default function AdminRegisterPage() {
  return (
    <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="mb-2 inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        Master Admin Approval Required
      </div>
      <h1 className="text-2xl font-bold text-slate-900">Request Admin Access</h1>
      <p className="mt-2 text-sm text-slate-600">
        Submit an admin registration request. You can sign in once the Master Admin approves your account.
      </p>

      <RegisterForm isAdminPortal />

      <p className="mt-6 text-center text-sm text-slate-600">
        Already approved?{' '}
        <Link to="/admin/login" className="font-medium text-indigo-600 hover:text-indigo-700">
          Admin Portal Sign In
        </Link>
      </p>
    </section>
  );
}
