import { Link } from 'react-router-dom';
import RegisterForm from '../features/auth/RegisterForm.jsx';

export default function RegisterPage() {
  return (
    <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-bold text-slate-900">Create Account</h1>
      <p className="mt-2 text-sm text-slate-600">
        Create a customer account to discover events and book tickets.
      </p>

      <RegisterForm />

      <p className="mt-6 text-center text-sm text-slate-600">
        Already registered?{' '}
        <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-700">
          Sign In
        </Link>
      </p>
    </section>
  );
}
