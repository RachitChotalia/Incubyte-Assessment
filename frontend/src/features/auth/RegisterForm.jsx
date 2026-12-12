import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useAdminRegisterMutation, useRegisterMutation } from './useAuth.js';
import { validateRegisterFields } from './validation.js';

export default function RegisterForm({ isAdminPortal = false }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('CUSTOMER');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [requestSuccess, setRequestSuccess] = useState('');

  const registerMutation = useRegisterMutation();
  const adminRegisterMutation = useAdminRegisterMutation();
  const activeMutation = isAdminPortal ? adminRegisterMutation : registerMutation;
  const navigate = useNavigate();

  function clearErrorOnChange(field) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (activeMutation.isError) {
      activeMutation.reset();
    }
    if (requestSuccess) {
      setRequestSuccess('');
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const errors = validateRegisterFields({ name, email, password, confirmPassword });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    if (isAdminPortal) {
      adminRegisterMutation.mutate(
        { name, email, password },
        {
          onSuccess: (response) => {
            setRequestSuccess(
              response?.message ||
                'Admin access request submitted. Pending Master Admin approval.',
            );
            setName('');
            setEmail('');
            setPassword('');
            setConfirmPassword('');
          },
        },
      );
      return;
    }

    registerMutation.mutate(
      { name, email, password, role },
      {
        onSuccess: () => {
          navigate('/', { replace: true });
        },
      },
    );
  }

  const serverError = activeMutation.isError ? normalizeApiError(activeMutation.error) : null;
  const submitLabel = isAdminPortal ? 'Submit Admin Request' : 'Create Account';

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
      {serverError && <Alert variant="error">{serverError.message}</Alert>}
      {requestSuccess && (
        <Alert variant="success" title="Request Submitted">
          <p>{requestSuccess}</p>
          <Link
            to="/admin/login"
            className="mt-2 inline-block font-semibold text-[#F09D2B] underline transition-colors hover:text-[#F7B14A]"
          >
            Go to Admin Portal Sign In
          </Link>
        </Alert>
      )}

      <FormField
        id={isAdminPortal ? 'admin-register-name' : 'register-name'}
        label="Full Name"
        type="text"
        autoComplete="name"
        placeholder="Jane Doe"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          clearErrorOnChange('name');
        }}
        error={fieldErrors.name}
        disabled={activeMutation.isPending}
      />

      <FormField
        id={isAdminPortal ? 'admin-register-email' : 'register-email'}
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          clearErrorOnChange('email');
        }}
        error={fieldErrors.email}
        disabled={activeMutation.isPending}
      />

      {!isAdminPortal && (
        <div>
          <label htmlFor="register-role" className="block text-sm font-medium text-[#C6C0B4]">
            Account Type
          </label>
          <select
            id="register-role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              clearErrorOnChange('role');
            }}
            disabled={activeMutation.isPending}
            className="mt-1.5 block h-10 w-full rounded-lg border border-[rgba(243,239,230,0.18)] bg-[#0C0B0A] px-3.5 py-2 text-sm text-[#F3EFE6] transition-colors hover:border-[rgba(243,239,230,0.34)] focus:border-[#F09D2B] focus:outline-none focus:ring-2 focus:ring-[#F09D2B]/20 disabled:cursor-not-allowed disabled:bg-[#161412] disabled:text-[#A19A8E]"
          >
            <option value="CUSTOMER">Customer (Discover &amp; Book Events)</option>
            <option value="ORGANISER">Event Organiser (Propose Events for Approval)</option>
          </select>
        </div>
      )}

      <FormField
        id={isAdminPortal ? 'admin-register-password' : 'register-password'}
        label="Password"
        type="password"
        autoComplete="new-password"
        placeholder="Minimum 8 characters"
        hint="Must be at least 8 characters long."
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          clearErrorOnChange('password');
        }}
        error={fieldErrors.password}
        disabled={activeMutation.isPending}
      />

      <FormField
        id={isAdminPortal ? 'admin-register-confirm-password' : 'register-confirm-password'}
        label="Confirm Password"
        type="password"
        autoComplete="new-password"
        placeholder="Re-enter your password"
        value={confirmPassword}
        onChange={(e) => {
          setConfirmPassword(e.target.value);
          clearErrorOnChange('confirmPassword');
        }}
        error={fieldErrors.confirmPassword}
        disabled={activeMutation.isPending}
      />

      <Button type="submit" disabled={activeMutation.isPending} className="w-full">
        {activeMutation.isPending ? 'Submitting...' : submitLabel}
      </Button>
    </form>
  );
}
