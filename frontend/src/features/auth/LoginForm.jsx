import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getSafeRedirectPath } from '../../components/routing/GuestOnlyRoute.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useAdminLoginMutation, useLoginMutation } from './useAuth.js';
import { validateLoginFields } from './validation.js';

export default function LoginForm({ isAdminPortal = false }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const customerLoginMutation = useLoginMutation();
  const adminLoginMutation = useAdminLoginMutation();
  const loginMutation = isAdminPortal ? adminLoginMutation : customerLoginMutation;
  const navigate = useNavigate();
  const location = useLocation();

  function clearErrorOnChange(field) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (loginMutation.isError) {
      loginMutation.reset();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const errors = validateLoginFields({ email, password });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    const fallbackDestination = isAdminPortal ? '/admin' : '/';
    const requestedFrom = location.state?.from?.pathname;
    const redirectTo = requestedFrom ? getSafeRedirectPath(requestedFrom) : fallbackDestination;

    loginMutation.mutate(
      { email, password },
      {
        onSuccess: () => {
          navigate(redirectTo, { replace: true });
        },
      },
    );
  }

  const serverError = loginMutation.isError ? normalizeApiError(loginMutation.error) : null;
  const submitLabel = isAdminPortal ? 'Sign In to Admin Portal' : 'Sign In';

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
      {serverError && <Alert variant="error">{serverError.message}</Alert>}

      <FormField
        id={isAdminPortal ? 'admin-login-email' : 'login-email'}
        label="Email"
        type="email"
        autoComplete="email"
        placeholder={isAdminPortal ? 'admin@eventbook.local' : 'you@example.com'}
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          clearErrorOnChange('email');
        }}
        error={fieldErrors.email}
        disabled={loginMutation.isPending}
      />

      <FormField
        id={isAdminPortal ? 'admin-login-password' : 'login-password'}
        label="Password"
        type="password"
        autoComplete="current-password"
        placeholder="Enter your password"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          clearErrorOnChange('password');
        }}
        error={fieldErrors.password}
        disabled={loginMutation.isPending}
      />

      <Button type="submit" disabled={loginMutation.isPending} className="w-full">
        {loginMutation.isPending ? 'Signing In...' : submitLabel}
      </Button>
    </form>
  );
}
