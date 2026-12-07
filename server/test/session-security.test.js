const test = require('node:test');
const assert = require('node:assert/strict');
const {
  issueSession, clearSessionCookie, readSessionCookie, verifySession,
  isSessionRevoked, revokeSession, isSameOrigin
} = require('../src/services/session.service');

test('a sessão usa cookie HttpOnly e pode ser revogada sem afetar outra sessão', async () => {
  process.env.JWT_SECRET ||= 'signed-cookie-secret-for-local-tests-only';
  const response = {
    set() {},
    cookie(name, value, options) { this.issued = { name, value, options }; },
    clearCookie(name, options) { this.cleared = { name, options }; }
  };
  const user = { id: 'user-test', company_id: 'company-test', role: 'Analista' };
  issueSession(response, user);
  const { name, value, options } = response.issued;
  assert.equal(options.httpOnly, true);
  assert.equal(options.sameSite, 'lax');
  const token = readSessionCookie({ headers: { cookie: `other=1; ${name}=${value}` } });
  const first = verifySession(token);
  assert.equal(first.company_id, user.company_id);
  assert.ok(first.jti);
  issueSession(response, user);
  const second = verifySession(response.issued.value);
  assert.notEqual(first.jti, second.jti);
  if (!require('../src/config/supabase').isSupabaseConfigured()) {
    await revokeSession(first);
    assert.equal(await isSessionRevoked(first.jti), true);
    assert.equal(await isSessionRevoked(second.jti), false);
  }
  clearSessionCookie(response);
  assert.equal(response.cleared.name, name);
  assert.equal(response.cleared.options.path, options.path);
});

test('a política de origem aceita o próprio site e recusa sites externos', () => {
  const host = 'desk.example.com';
  assert.equal(isSameOrigin({ headers: { host, origin: `https://${host}` } }), true);
  assert.equal(isSameOrigin({ headers: { host, origin: 'https://outro.example.com' } }), false);
});
