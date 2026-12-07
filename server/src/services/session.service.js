const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { rawSupabase } = require('../config/supabase');

const SESSION_SECONDS = 12 * 60 * 60;
const production = process.env.NODE_ENV === 'production';
const cookieName = production ? '__Host-brisoft_session' : 'brisoft_session';
const cookieOptions = { httpOnly: true, secure: production, sameSite: 'lax', path: '/' };
const revokedInMemory = new Map();

function issueSession(res, user) {
  const token = jwt.sign({
    id: user.id, company_id: user.company_id, role: user.role,
    email: user.email, name: user.name, is_temporary: user.is_temporary === true
  }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: SESSION_SECONDS, jwtid: randomUUID() });
  res.set('Cache-Control', 'no-store');
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: SESSION_SECONDS * 1000 });
}

function clearSessionCookie(res) {
  res.set('Cache-Control', 'no-store');
  res.clearCookie(cookieName, cookieOptions);
}

function readSessionCookie(req) {
  const prefix = `${cookieName}=`;
  return String(req.headers.cookie || '').split(';').map(item => item.trim())
    .find(item => item.startsWith(prefix))?.slice(prefix.length) || null;
}

function verifySession(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  if (!payload?.id || (production && (!payload.jti || !payload.exp))) throw new Error('Sessão inválida.');
  return payload;
}

async function isSessionRevoked(id) {
  if (!id) return false;
  if (!rawSupabase) return revokedInMemory.has(id);
  const { data, error } = await rawSupabase.from('revoked_sessions')
    .select('id').eq('id', id).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function revokeSession(session) {
  if (!session.jti || !session.exp) return;
  if (!rawSupabase) {
    revokedInMemory.set(session.jti, session.exp);
    return;
  }
  const { error } = await rawSupabase.from('revoked_sessions')
    .upsert({ id: session.jti, expires_at: new Date(session.exp * 1000).toISOString() });
  if (error) throw error;
}

async function purgeExpiredRevocations() {
  if (!rawSupabase) {
    for (const [id, exp] of revokedInMemory) {
      if (exp * 1000 <= Date.now()) revokedInMemory.delete(id);
    }
    return;
  }
  const { error } = await rawSupabase.from('revoked_sessions').delete().lt('expires_at', new Date().toISOString());
  if (error) throw error;
}

function isSameOrigin(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return (url.host === req.headers.host && (!production || url.protocol === 'https:'))
      || (!production && req.headers['sec-fetch-site'] === 'same-origin');
  } catch {
    return false;
  }
}

module.exports = {
  issueSession, clearSessionCookie, readSessionCookie, verifySession,
  isSessionRevoked, revokeSession, purgeExpiredRevocations, isSameOrigin
};
