import bcrypt from 'bcrypt';
import request from 'supertest';

export function extractCookies(setCookieHeaders = []) {
  const parsed = {};
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';');
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0) {
      parsed[pair.slice(0, eqIndex).trim()] = decodeURIComponent(pair.slice(eqIndex + 1).trim());
    }
  }
  return parsed;
}

export async function fetchCsrf(agent) {
  const res = await agent.get('/api/auth/csrf');
  return res.body.csrfToken;
}

export async function registerUserAgent(
  app,
  { name = 'Test User', email = 'user@example.com', password = 'Password123!', role } = {},
) {
  const agent = request.agent(app);
  const initialCsrf = await fetchCsrf(agent);
  const res = await agent
    .post('/api/auth/register')
    .set('X-CSRF-Token', initialCsrf)
    .send({ name, email, password, ...(role ? { role } : {}) });

  return {
    agent,
    res,
    user: res.body.user,
    csrfToken: res.body.csrfToken,
  };
}

export async function createAdminAgent(
  app,
  prisma,
  {
    name = 'Admin User',
    email = 'admin@example.com',
    password = 'Password123!',
    adminStatus = 'APPROVED',
  } = {},
) {
  const passwordHash = await bcrypt.hash(password, 10);
  const admin = await prisma.user.create({
    data: {
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'ADMIN',
      adminStatus,
    },
  });

  const agent = request.agent(app);
  const initialCsrf = await fetchCsrf(agent);
  const loginRes = await agent
    .post('/api/auth/admin/login')
    .set('X-CSRF-Token', initialCsrf)
    .send({ email, password });

  return {
    agent,
    admin,
    res: loginRes,
    user: loginRes.body.user,
    csrfToken: loginRes.body.csrfToken,
  };
}

export async function loginMasterAdminAgent(app, env) {
  const agent = request.agent(app);
  const initialCsrf = await fetchCsrf(agent);
  const loginRes = await agent
    .post('/api/auth/admin/login')
    .set('X-CSRF-Token', initialCsrf)
    .send({
      email: env.MASTER_ADMIN_EMAIL,
      password: env.MASTER_ADMIN_PASSWORD,
    });

  return {
    agent,
    res: loginRes,
    user: loginRes.body.user,
    csrfToken: loginRes.body.csrfToken,
  };
}
