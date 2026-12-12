import { Link } from 'react-router-dom';
import LoginForm from '../features/auth/LoginForm.jsx';

export default function AdminLoginPage() {
  return (
    <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="mb-2 inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
        Restricted Portal
      </div>
      <h1 className="text-2xl font-bold text-slate-900">Admin Portal Sign In</h1>
      <p className="mt-2 text-sm text-slate-600">
        Sign in with the Master Admin credentials or an approved Admin account.
      </p>

      <LoginForm isAdminPortal />

      <div className="mt-6 space-y-2 text-center text-sm text-slate-600">
        <p>
          Need administrator access?{' '}
          <Link to="/admin/register" className="font-medium text-indigo-600 hover:text-indigo-700">
            Request Admin Access
          </Link>
        </p>
        <p className="text-xs text-slate-500">
          Customer or Organiser?{' '}
          <Link to="/login" className="font-medium text-slate-700 hover:text-indigo-600">
            Main Sign In
          </Link>
        </p>
      </div>
    </section>
  );
}
