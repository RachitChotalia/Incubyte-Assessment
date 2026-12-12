const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value) {
  return EMAIL_REGEX.test(String(value || '').trim());
}

/**
 * Validate login form inputs on the client before submitting.
 */
export function validateLoginFields({ email, password }) {
  const errors = {};

  if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  }

  return errors;
}

/**
 * Validate registration form inputs on the client before submitting.
 */
export function validateRegisterFields({ name, email, password, confirmPassword }) {
  const errors = {};
  const trimmedName = String(name || '').trim();

  if (trimmedName.length < 2 || trimmedName.length > 100) {
    errors.name = 'Name must be at least 2 characters (max 100).';
  }

  if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password || password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}
