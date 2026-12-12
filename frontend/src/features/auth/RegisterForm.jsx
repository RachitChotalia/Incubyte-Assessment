import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import FormField from '../../components/ui/FormField.jsx';
import { normalizeApiError } from '../../lib/apiClient.js';
import { useRegisterMutation } from './useAuth.js';
import { validateRegisterFields } from './validation.js';

export default function RegisterForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const registerMutation = useRegisterMutation();
  const navigate = useNavigate();

  function clearErrorOnChange(field) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (registerMutation.isError) {
      registerMutation.reset();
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
    registerMutation.mutate(
      { name, email, password },
      {
        onSuccess: () => {
          navigate('/', { replace: true });
        },
      },
    );
  }

  const serverError = registerMutation.isError
    ? normalizeApiError(registerMutation.error)
    : null;

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
      {serverError && <Alert variant="error">{serverError.message}</Alert>}

      <FormField
        id="register-name"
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
        disabled={registerMutation.isPending}
      />

      <FormField
        id="register-email"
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
        disabled={registerMutation.isPending}
      />

      <FormField
        id="register-password"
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
        disabled={registerMutation.isPending}
      />

      <FormField
        id="register-confirm-password"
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
        disabled={registerMutation.isPending}
      />

      <Button type="submit" disabled={registerMutation.isPending} className="w-full">
        {registerMutation.isPending ? 'Creating Account...' : 'Create Account'}
      </Button>
    </form>
  );
}
