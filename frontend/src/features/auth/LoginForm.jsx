import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getSafeRedirectPath } from '../../components/routing/GuestOnlyRoute.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useLoginMutation } from './useAuth.js';
import { validateLoginFields } from './validation.js';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const loginMutation = useLoginMutation();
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
    const redirectTo = getSafeRedirectPath(location.state?.from?.pathname);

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

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
      {serverError && <Alert variant="error">{serverError.message}</Alert>}

      <FormField
        id="login-email"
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
        disabled={loginMutation.isPending}
      />

      <FormField
        id="login-password"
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
        {loginMutation.isPending ? 'Signing In...' : 'Sign In'}
      </Button>
    </form>
  );
}
