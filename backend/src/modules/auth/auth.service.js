import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { ConflictError, ForbiddenError, UnauthorizedError } from '../../errors/AppError.js';
import { generateSignedCsrfToken } from '../../middleware/csrf.js';
import { createUsersRepository } from '../users/users.repository.js';

const DEFAULT_BCRYPT_ROUNDS = 10;

export function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    ...(user.role === 'ADMIN' || user.role === 'MASTER_ADMIN'
      ? { adminStatus: user.adminStatus ?? 'APPROVED' }
      : {}),
    createdAt: user.createdAt,
  };
}

function timingSafeCompareStrings(a, b) {
  const digestA = crypto.createHash('sha256').update(String(a)).digest();
  const digestB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(digestA, digestB);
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
  const dummyHashPromise = bcrypt.hash(crypto.randomBytes(16).toString('hex'), bcryptRounds);

  function buildAuthSessionResult(user) {
    return {
      user: sanitizeUser(user),
      accessToken: signAccessToken(user, env),
      csrfToken: generateSignedCsrfToken(env.CSRF_SECRET),
    };
  }

  return {
    issueCsrfToken() {
      return generateSignedCsrfToken(env.CSRF_SECRET);
    },

    async register({ name, email, password, role = 'CUSTOMER' }) {
      if (email === env.MASTER_ADMIN_EMAIL) {
        throw new ConflictError('Email is already registered');
      }

      const existing = await usersRepository.findAuthByEmail(email);
      if (existing) {
        throw new ConflictError('Email is already registered');
      }

      const passwordHash = await bcrypt.hash(password, bcryptRounds);
      let user;
      try {
        user = await usersRepository.createUser({
          name,
          email,
          passwordHash,
          role,
          adminStatus: 'APPROVED',
        });
      } catch (err) {
        if (err?.code === 'P2002') {
          throw new ConflictError('Email is already registered');
        }
        throw err;
      }

      return buildAuthSessionResult(user);
    },

    async registerAdminRequest({ name, email, password }) {
      if (email === env.MASTER_ADMIN_EMAIL) {
        throw new ConflictError('Email is already registered');
      }

      const existing = await usersRepository.findAuthByEmail(email);
      if (existing) {
        throw new ConflictError('Email is already registered');
      }

      const passwordHash = await bcrypt.hash(password, bcryptRounds);
      let user;
      try {
        user = await usersRepository.createUser({
          name,
          email,
          passwordHash,
          role: 'ADMIN',
          adminStatus: 'PENDING',
        });
      } catch (err) {
        if (err?.code === 'P2002') {
          throw new ConflictError('Email is already registered');
        }
        throw err;
      }

      return { user: sanitizeUser(user) };
    },

    async login({ email, password }) {
      if (email === env.MASTER_ADMIN_EMAIL) {
        await dummyHashPromise;
        if (!timingSafeCompareStrings(password, env.MASTER_ADMIN_PASSWORD)) {
          throw new UnauthorizedError('Invalid email or password');
        }
        throw new ForbiddenError('Administrators must sign in through the Admin Portal');
      }

      const user = await usersRepository.findAuthByEmail(email);
      const hashToCheck = user ? user.passwordHash : await dummyHashPromise;
      const passwordValid = await bcrypt.compare(password, hashToCheck);

      if (!user || !passwordValid) {
        throw new UnauthorizedError('Invalid email or password');
      }

      if (user.role === 'ADMIN' || user.role === 'MASTER_ADMIN') {
        throw new ForbiddenError('Administrators must sign in through the Admin Portal');
      }

      return buildAuthSessionResult(user);
    },

    async loginAdmin({ email, password }) {
      if (email === env.MASTER_ADMIN_EMAIL) {
        await dummyHashPromise;
        if (!timingSafeCompareStrings(password, env.MASTER_ADMIN_PASSWORD)) {
          throw new UnauthorizedError('Invalid email or password');
        }

        const placeholderHash = await bcrypt.hash(
          crypto.randomBytes(24).toString('hex'),
          bcryptRounds,
        );
        const masterUser = await usersRepository.upsertMasterAdmin({
          email: env.MASTER_ADMIN_EMAIL,
          passwordHash: placeholderHash,
        });

        return buildAuthSessionResult(masterUser);
      }

      const user = await usersRepository.findAuthByEmail(email);
      const hashToCheck = user ? user.passwordHash : await dummyHashPromise;
      const passwordValid = await bcrypt.compare(password, hashToCheck);

      if (!user || !passwordValid) {
        throw new UnauthorizedError('Invalid email or password');
      }

      if (user.role !== 'ADMIN' && user.role !== 'MASTER_ADMIN') {
        throw new ForbiddenError('Only approved administrators can sign in through the Admin Portal');
      }

      if (user.adminStatus === 'PENDING') {
        throw new ForbiddenError('Your admin account is pending Master Admin approval');
      }

      if (user.adminStatus === 'REJECTED') {
        throw new ForbiddenError('Your admin access request has been rejected');
      }

      return buildAuthSessionResult(user);
    },

    async logout(userId) {
      await usersRepository.incrementTokenVersion(userId);
    },
  };
}
