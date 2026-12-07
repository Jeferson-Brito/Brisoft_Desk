// ==========================================================================
// BRISOFT DESK - AUTH MIDDLEWARE
// Verifica JWT e permissões de administrador
// ==========================================================================

const { supabase, rawSupabase, isSupabaseConfigured, isSaasTenancyEnabled } = require('../config/supabase');
const { enrichUserAccess, isAdmin, isSupervisor } = require('../services/access-control.service');
const { LEGACY_COMPANY_ID, runWithTenant } = require('../services/tenant-context');
const { isSessionRevoked, readSessionCookie, verifySession } = require('../services/session.service');

const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const AUTH_USER_CACHE_MS = 30 * 1000;
const authenticatedUsers = new Map();
const USER_COLUMNS = isSaasTenancyEnabled()
  ? 'id, name, email, role, company_id, auth_user_id, onboarding_completed_at, department_id, avatar_url, is_active, is_temporary, departments!users_department_id_fkey(name)'
  : 'id, name, email, role, department_id, avatar_url, is_active, is_temporary, departments!users_department_id_fkey(name)';
const USER_COLUMNS_WITH_CREDENTIALS = isSaasTenancyEnabled()
  ? 'id, name, email, role, company_id, auth_user_id, onboarding_completed_at, department_id, avatar_url, is_active, is_temporary, credentials_changed_at, departments!users_department_id_fkey(name)'
  : 'id, name, email, role, department_id, avatar_url, is_active, is_temporary, credentials_changed_at, departments!users_department_id_fkey(name)';
let credentialsColumnAvailable = true;

function invalidateAuthCache(userId) {
  const prefix = `${userId}:`;
  for (const key of authenticatedUsers.keys()) {
    if (String(key).startsWith(prefix)) authenticatedUsers.delete(key);
  }
}

async function stampCredentialsChanged(userId) {
  if (!isSupabaseConfigured() || !userId) return;
  const { error } = await supabase
    .from('users')
    .update({ credentials_changed_at: new Date().toISOString() })
    .eq('id', userId);
  if (error && !/credentials_changed_at/i.test(error.message || '')) {
    console.warn('Não foi possível registrar a troca de credenciais:', error.message);
  }
  invalidateAuthCache(userId);
}

async function loadAuthenticatedUserRow(userId) {
  const columns = credentialsColumnAvailable ? USER_COLUMNS_WITH_CREDENTIALS : USER_COLUMNS;
  const result = await rawSupabase.from('users').select(columns).eq('id', userId).single();
  if (result.error && credentialsColumnAvailable && /credentials_changed_at/i.test(result.error.message || '')) {
    credentialsColumnAvailable = false;
    return rawSupabase.from('users').select(USER_COLUMNS).eq('id', userId).single();
  }
  return result;
}

function assertCredentialsStillValid(payload, user) {
  if (!user?.credentials_changed_at || !payload?.iat) return;
  const changedMs = new Date(user.credentials_changed_at).getTime();
  if (Number.isFinite(changedMs) && changedMs > payload.iat * 1000 + 2000) {
    throw new Error('Sessão inválida ou expirada');
  }
}

async function resolveAuthenticatedUser(token) {
  const payload = verifySession(token);
  if (await isSessionRevoked(payload.jti)) throw new Error('Sessão encerrada');

  if (payload.id === '__temp_admin__' && payload.is_temporary === true) {
    const { isTempAdminActive } = require('../controllers/auth.controller');
    if (!isTempAdminActive()) throw new Error('Administrador temporário desativado');
    return { ...payload, company_id: payload.company_id || LEGACY_COMPANY_ID };
  }

  if (!isSupabaseConfigured()) return payload;

  const cacheKey = `${payload.id}:${payload.iat || 0}`;
  const cached = authenticatedUsers.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return { ...payload, ...cached.user };

  const { data: user, error } = await loadAuthenticatedUserRow(payload.id);

  if (error || !user || user.is_active === false) throw new Error('Usuário inativo ou inexistente');
  assertCredentialsStillValid(payload, user);
  const resolvedUser = {
    ...payload,
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    company_id: user.company_id,
    onboarding_completed_at: user.onboarding_completed_at,
    avatar_url: user.avatar_url || payload.avatar_url || null,
    department_id: user.department_id,
    department_name: user.departments?.name || null,
    is_temporary: !!user.is_temporary
  };
  const userWithAccess = resolvedUser.company_id
    ? await runWithTenant(resolvedUser, () => enrichUserAccess(resolvedUser))
    : await enrichUserAccess(resolvedUser);
  authenticatedUsers.set(cacheKey, { user: userWithAccess, expiresAt: Date.now() + AUTH_USER_CACHE_MS });
  if (authenticatedUsers.size > 1000) {
    for (const [key, entry] of authenticatedUsers) {
      if (entry.expiresAt <= Date.now()) authenticatedUsers.delete(key);
    }
  }
  return userWithAccess;
}

/**
 * Middleware que exige um JWT válido no header Authorization.
 * Injeta req.user com os dados do token.
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = readSessionCookie(req) || (process.env.NODE_ENV !== 'production' && authHeader?.split(' ')[1]);

  if (!token) {
    return res.status(401).json({ success: false, error: 'Não autenticado. Faça login para continuar.' });
  }

  try {
    req.user = await resolveAuthenticatedUser(token);
    res.set?.('Cache-Control', 'no-store');
    return req.user.company_id ? runWithTenant(req.user, next) : next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Sessão inválida ou expirada. Faça login novamente.' });
  }
}

function countAttempt(key, now) {
  const previous = loginAttempts.get(key);
  const entry = !previous || now - previous.startedAt >= LOGIN_WINDOW_MS
    ? { startedAt: now, count: 0 }
    : previous;
  entry.count += 1;
  loginAttempts.set(key, entry);
  return entry.count;
}

function loginRateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const ipAttempts = countAttempt(`ip:${ip}`, now);
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
  if (ipAttempts > 100 || (email && countAttempt(`login:${ip}:${email}`, now) > LOGIN_MAX_ATTEMPTS)) {
    return res.status(429).json({ success: false, error: 'Muitas tentativas de login. Aguarde alguns minutos.' });
  }
  return next();
}

function clearLoginAttempts(req) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  if (typeof req.body?.email !== 'string') return;
  loginAttempts.delete(`login:${ip}:${req.body.email.trim().toLowerCase().slice(0, 254)}`);
}

/**
 * Middleware que exige role 'Administrador'.
 * Deve ser usado APÓS requireAuth.
 */
function requireAdmin(req, res, next) {
  if (!isAdmin(req.user)) {
    return res.status(403).json({ success: false, error: 'Acesso restrito a administradores.' });
  }
  next();
}

function requireSupervisorOrAdmin(req, res, next) {
  if (!isAdmin(req.user) && !isSupervisor(req.user)) {
    return res.status(403).json({ success: false, error: 'Acesso restrito a supervisores e administradores.' });
  }
  next();
}

const loginRateCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of loginAttempts) {
    if (now - entry.startedAt >= LOGIN_WINDOW_MS) loginAttempts.delete(key);
  }
  for (const [key, entry] of authenticatedUsers) {
    if (entry.expiresAt <= now) authenticatedUsers.delete(key);
  }
}, 60 * 1000);
loginRateCleanup.unref?.();

module.exports = { requireAuth, requireAdmin, requireSupervisorOrAdmin, resolveAuthenticatedUser, loginRateLimit, clearLoginAttempts, stampCredentialsChanged, invalidateAuthCache };
