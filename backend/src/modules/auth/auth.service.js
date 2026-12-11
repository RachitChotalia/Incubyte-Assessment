import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { ConflictError, UnauthorizedError } from '../../errors/AppError.js';
import { generateSignedCsrfToken } from '../../middleware/csrf.js';
import { createUsersRepository } from '../users/users.repository.js';

const DEFAULT_BCRYPT_ROUNDS = 10;
// Precomputed valid bcrypt hash used to equalize timing when login email is absent
const DUMMY_PASSWORD_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8h7Z3yQz6vW9z8X0H2F4V6b8N0q1eW';

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function signAccessToken(user, env) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      tokenVersion: user.tokenVersion,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN,
    },
  );
}

export function createAuthService({
  env,
  usersRepository = createUsersRepository(),
  bcryptRounds = DEFAULT_BCRYPT_ROUNDS,
} = {}) {
  return {
    issueCsrfToken() {
      return generateSignedCsrfToken(env.CSRF_SECRET);
    },

    async register({ name, email, password }) {
      const existing = await usersRepository.findAuthByEmail(email);
      if (existing) {
        throw new ConflictError('Email is already registered');
      }

      const passwordHash = await bcrypt.hash(password, bcryptRounds);
      let user;
      try {
        user = await usersRepository.createCustomer({ name, email, passwordHash });
      } catch (err) {
        if (err?.code === 'P2002') {
          throw new ConflictError('Email is already registered');
        }
        throw err;
      }

      return {
        user: sanitizeUser(user),
        accessToken: signAccessToken(user, env),
        csrfToken: generateSignedCsrfToken(env.CSRF_SECRET),
      };
    },

    async login({ email, password }) {
      const user = await usersRepository.findAuthByEmail(email);
      const hashToCheck = user ? user.passwordHash : DUMMY_PASSWORD_HASH;
      const passwordValid = await bcrypt.compare(password, hashToCheck);

      if (!user || !passwordValid) {
        throw new UnauthorizedError('Invalid email or password');
      }

      return {
        user: sanitizeUser(user),
        accessToken: signAccessToken(user, env),
        csrfToken: generateSignedCsrfToken(env.CSRF_SECRET),
      };
    },

    async logout(userId) {
      await usersRepository.incrementTokenVersion(userId);
    },
  };
}
