import { Link } from 'react-router-dom';
import LoginForm from '../features/auth/LoginForm.jsx';

export default function LoginPage() {
  return (
    <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">Sign In</h1>
      <p className="mt-2 text-sm text-slate-600">
        Sign in to view your bookings or manage upcoming events.
      </p>

      <LoginForm />

      <p className="mt-6 text-center text-sm text-slate-600">
        Don&apos;t have an account?{' '}
        <Link to="/register" className="font-medium text-indigo-600 hover:text-indigo-700">
          Create Account
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-500">
        Administrator?{' '}
        <Link to="/admin/login" className="font-medium text-slate-700 hover:text-indigo-600">
          Sign in via Admin Portal
        </Link>
      </p>
    </section>
  );
}
