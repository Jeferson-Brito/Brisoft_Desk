// ==========================================================================
// BRISOFT DESK - AUTH CONTROLLER
// Login, logout e sessão de usuários
//
// SEGURANÇA: O administrador temporário existe APENAS em memória (runtime).
// Suas credenciais não são gravadas em arquivo, banco de dados ou código-fonte.
// O hash bcrypt é gerado dinamicamente no startup do processo Node.js.
// ==========================================================================

const bcrypt = require('bcryptjs');
const { supabase, rawSupabase, publicAuthClient, isSupabaseConfigured, isSaasTenancyEnabled } = require('../config/supabase');
const { enrichUserAccess } = require('../services/access-control.service');
const userCargoService = require('../services/user-cargo.service');
const { LEGACY_COMPANY_ID, runWithTenant } = require('../services/tenant-context');
const { randomUUID } = require('node:crypto');

const { issueSession, clearSessionCookie, readSessionCookie, verifySession, revokeSession } = require('../services/session.service');
const TERMS_VERSION = '2026-12-06';

function sanitizePhone(val) {
  if (!val || typeof val !== 'string') return null;
  if (val.includes('@')) return null;
  const digits = val.replace(/\D/g, '');
  if (digits.length < 10) return null;
  if (digits.length === 11 && digits[2] === '9') {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  }
  return null;
}

// ==========================================================================
// ADMIN TEMPORÁRIO EM MEMÓRIA (runtime only — sem rastro em disco)
// ==========================================================================
// O hash é gerado a partir da senha de bootstrap definida no ambiente.
// É mantido apenas enquanto o processo vive.
// Assim que você criar seu admin definitivo e excluir este, ele desaparece.
let _tempAdminHash = null;
const TEMP_ADMIN_EMAIL = process.env.BOOTSTRAP_ADMIN_EMAIL || 'admin@empresa.com';
const TEMP_ADMIN_ID = '__temp_admin__';

// Inicializa o hash do admin temporário de forma assíncrona no startup
async function initTempAdmin() {
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!password) {
    console.warn('⚠️ Admin temporário desativado. Defina BOOTSTRAP_ADMIN_PASSWORD apenas no primeiro acesso.');
    return;
  }
  _tempAdminHash = await bcrypt.hash(password, 12);
  console.log('🔑 Admin temporário de bootstrap habilitado em memória.');
}

// Retorna o admin temporário se as credenciais baterem (nunca persiste em disco)
async function checkTempAdmin(email, password) {
  if (!_tempAdminHash) return null;
  if (email.toLowerCase() !== TEMP_ADMIN_EMAIL) return null;
  const match = await bcrypt.compare(password, _tempAdminHash);
  if (!match) return null;
  return {
    id: TEMP_ADMIN_ID,
    name: 'Superadministrador',
    is_platform_admin: true,
    email: TEMP_ADMIN_EMAIL,
    role: 'Administrador',
    is_temporary: true,
    company_id: LEGACY_COMPANY_ID,
    onboarding_completed_at: new Date().toISOString(),
    avatar_url: null,
    department_id: null,
  };
}

// Chamado quando o admin temporário é excluído — apaga o hash da memória
function destroyTempAdmin() {
  _tempAdminHash = null;
  console.log('🗑️ Admin temporário destruído. Acesso com credenciais de bootstrap desabilitado.');
}

function isTempAdminActive() {
  return !!_tempAdminHash;
}

function normalizeCompanyName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').slice(0, 160);
}

function companySlug(value) {
  const base = String(value || 'empresa')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    .slice(0, 80) || 'empresa';
  return `${base}-${randomUUID().slice(0, 8)}`;
}

async function buildAppSession(user) {
  const department_name = user.departments?.name || null;
  const department_color = user.departments?.color || null;
  const { password_hash, ...publicUser } = user;
  const resolved = user.company_id
    ? await runWithTenant(user, () => enrichUserAccess({ ...publicUser, department_name, department_color }))
    : await enrichUserAccess({ ...publicUser, department_name, department_color });
  Object.assign(publicUser, resolved, { department_name, department_color });
  if (user.company_id) await runWithTenant(user, () => userCargoService.enrichUserWithCargo(publicUser));
  else await userCargoService.enrichUserWithCargo(publicUser);
  return publicUser;
}

// ==========================================================================
// CONTROLLER
// ==========================================================================

class AuthController {

  /**
   * POST /api/auth/sso
   * Exchanges a verified Supabase Auth session for the application's scoped JWT.
   * A first user creates one isolated company workspace and becomes its admin.
   */
  async sso(req, res) {
    if (!isSaasTenancyEnabled()) {
      return res.status(503).json({ success: false, error: 'Cadastro SaaS ainda não está habilitado. Aplique a migração de isolamento primeiro.' });
    }
    if (!isSupabaseConfigured() || !rawSupabase) {
      return res.status(503).json({ success: false, error: 'Cadastro indisponível: Supabase não configurado.' });
    }
    const intent = req.body?.intent ?? 'google_login';
    if (!['google_login', 'google_register', 'email_signup'].includes(intent)) {
      return res.status(400).json({ success: false, error: 'Fluxo de autenticação inválido.' });
    }

    const accessToken = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (!accessToken) return res.status(401).json({ success: false, error: 'Sessão do provedor ausente.' });

    try {
      const { data: authData, error: authError } = await rawSupabase.auth.getUser(accessToken);
      const identity = authData?.user;
      const email = String(identity?.email || '').trim().toLowerCase();
      if (authError || !identity || !email || !identity.email_confirmed_at) {
        return res.status(401).json({ success: false, error: 'Confirme seu e-mail no provedor antes de continuar.' });
      }

      let { data: user, error } = await rawSupabase.from('users')
        .select('id, name, email, role, company_id, auth_user_id, onboarding_completed_at, department_id, avatar_url, status, is_active, is_temporary, phone, departments!users_department_id_fkey(id, name, color)')
        .eq('email', email).maybeSingle();
      if (error) throw error;

      if (intent === 'email_signup' && !identity.identities?.some(item => item.provider === 'email')) {
        return res.status(400).json({ success: false, error: 'Use o fluxo de cadastro correspondente à sua conta.' });
      }

      if (user) {
        if (intent === 'google_register') {
          return res.status(409).json({ code: 'ACCOUNT_EXISTS', error: 'Esta conta já está cadastrada. Entre pela tela de login.' });
        }
        if (user.is_active === false || (user.auth_user_id && user.auth_user_id !== identity.id)) {
          return res.status(401).json({ success: false, error: 'Não foi possível vincular esta conta.' });
        }
        if (!user.auth_user_id) {
          const linked = await rawSupabase.from('users').update({ auth_user_id: identity.id })
            .eq('id', user.id).is('auth_user_id', null).select('id').maybeSingle();
          if (linked.error || !linked.data) throw linked.error || new Error('Não foi possível vincular a conta.');
          user.auth_user_id = identity.id;
        }
      } else {
        if (intent === 'google_login') {
          return res.status(404).json({
            code: 'ACCOUNT_NOT_REGISTERED',
            error: 'Esta conta Google ainda não está cadastrada no Brisoft Desk. Clique em Criar conta para começar.'
          });
        }

        const metadataName = identity.user_metadata?.full_name || identity.user_metadata?.name || '';
        const googleRegistration = intent === 'google_register';
        if (googleRegistration && req.body?.complete_registration !== true) {
          return res.json({ success: true, needs_company: true, suggested_name: metadataName });
        }

        const acceptedVersion = req.body?.terms_version ??
          (googleRegistration ? null : identity.user_metadata?.terms_version);
        if (acceptedVersion !== TERMS_VERSION) {
          return res.status(422).json({
            success: false,
            code: 'TERMS_ACCEPTANCE_REQUIRED',
            error: 'Leia e aceite os Termos de Uso para concluir o cadastro.'
          });
        }

        const companyName = normalizeCompanyName(googleRegistration
          ? req.body?.company_name
          : identity.user_metadata?.company_name);
        const name = String(googleRegistration ? req.body?.name || '' : metadataName || email.split('@')[0])
          .trim().replace(/\s+/g, ' ').slice(0, 100);
        if (companyName.length < 2 || name.length < 2) {
          return res.status(400).json({ success: false, error: 'Informe seu nome e o nome da empresa.' });
        }

        const { data: company, error: companyError } = await rawSupabase.from('companies')
          .insert({ name: companyName, slug: companySlug(companyName) }).select('id, name').single();
        if (companyError || !company) throw companyError || new Error('Não foi possível criar a empresa.');

        const created = await rawSupabase.from('users').insert({
          company_id: company.id,
          auth_user_id: identity.id,
          name,
          email,
          password_hash: null,
          role: 'Administrador',
          is_active: true,
          is_temporary: false,
          status: 'online',
          terms_version: TERMS_VERSION,
          terms_accepted_at: new Date().toISOString(),
          onboarding_completed_at: null
        }).select('id, name, email, role, company_id, auth_user_id, onboarding_completed_at, department_id, avatar_url, status, is_active, is_temporary, phone, departments!users_department_id_fkey(id, name, color)').single();
        if (created.error || !created.data) {
          await rawSupabase.from('companies').delete().eq('id', company.id);
          throw created.error || new Error('Não foi possível criar o usuário.');
        }
        user = created.data;
      }

      const publicUser = await buildAppSession(user);
      const { clearLoginAttempts } = require('../middleware/auth.middleware');
      clearLoginAttempts(req);
      issueSession(res, publicUser);
      return res.json({ success: true, user: publicUser });
    } catch (err) {
      console.error('Erro ao provisionar conta:', err?.message || err);
      return res.status(500).json({ success: false, error: 'Não foi possível preparar sua conta. Tente novamente.' });
    }
  }

  publicAuthConfig(req, res) {
    const { url, anonKey } = require('../config/supabase').getPublicAuthConfig();
    const enabled = isSaasTenancyEnabled() && Boolean(url && anonKey);
    return res.json({ success: true, enabled, url: enabled ? url : null, anonKey: enabled ? anonKey : null });
  }

  /**
   * POST /api/auth/login
   * Body: { email, password }
   */
  async login(req, res) {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'E-mail e senha são obrigatórios.' });
    }

    try {
      // 1. Verificar admin temporário primeiro (em memória)
      const tempAdmin = await checkTempAdmin(email, password);
      if (tempAdmin) {
        const { clearLoginAttempts } = require('../middleware/auth.middleware');
        clearLoginAttempts(req);
        issueSession(res, tempAdmin);
        return res.json({ success: true, user: tempAdmin });
      }

      // 2. Verificar usuários do banco de dados
      if (!isSupabaseConfigured()) {
        return res.status(401).json({ success: false, error: 'Credenciais inválidas.' });
      }

      const userColumns = isSaasTenancyEnabled()
        ? 'id, name, email, role, company_id, auth_user_id, onboarding_completed_at, department_id, avatar_url, password_hash, is_active, is_temporary, phone, departments!users_department_id_fkey(id, name, color)'
        : 'id, name, email, role, department_id, avatar_url, password_hash, is_active, is_temporary, phone, departments!users_department_id_fkey(id, name, color)';
      const { data: users, error } = await rawSupabase
        .from('users')
        .select(userColumns)
        .eq('email', email.toLowerCase())
        .eq('is_active', true)
        .limit(1);

      if (error) throw error;
      if (!users || users.length === 0) {
        // A confirmação pode ter sido aberta em outro dispositivo sem concluir o callback.
        if (isSaasTenancyEnabled() && publicAuthClient) {
          const { data, error: providerError } = await publicAuthClient.auth.signInWithPassword({ email, password });
          if (!providerError && data?.session?.access_token) {
            return this.sso({
              headers: { authorization: 'Bearer ' + data.session.access_token },
              body: { intent: 'email_signup', terms_version: req.body.terms_version },
              ip: req.ip
            }, res);
          }
        }
        return res.status(401).json({ success: false, error: 'Credenciais inválidas.' });
      }

      const user = users[0];

      if (user.password_hash) {
        const passwordMatch = await bcrypt.compare(password, user.password_hash);
        if (!passwordMatch) return res.status(401).json({ success: false, error: 'Credenciais inválidas.' });
      } else if (isSaasTenancyEnabled() && publicAuthClient) {
        const { data: authData, error: authError } = await publicAuthClient.auth.signInWithPassword({ email: user.email, password });
        if (authError || !authData?.user || (user.auth_user_id && user.auth_user_id !== authData.user.id)) {
          return res.status(401).json({ success: false, error: 'Credenciais inválidas.' });
        }
        if (!user.auth_user_id) {
          const linked = await rawSupabase.from('users').update({ auth_user_id: authData.user.id }).eq('id', user.id);
          if (linked.error) throw linked.error;
          user.auth_user_id = authData.user.id;
        }
      } else {
        return res.status(401).json({ success: false, error: 'Credenciais inválidas.' });
      }

      const department_name = user.departments ? user.departments.name : null;
      const department_color = user.departments ? user.departments.color : null;

      user.phone = sanitizePhone(user.phone);

      const userWithAccess = await buildAppSession({ ...user, department_name, department_color });

      // Retorna os dados do usuário sem o hash da senha
      const userPublic = { ...userWithAccess, department_name, department_color, phone: user.phone };
      const { clearLoginAttempts } = require('../middleware/auth.middleware');
      clearLoginAttempts(req);
      issueSession(res, userPublic);
      return res.json({ success: true, user: userPublic });

    } catch (err) {
      console.error('Erro no login:', err);
      return res.status(500).json({ success: false, error: 'Erro interno ao processar login.' });
    }
  }

  /**
   * GET /api/auth/me
   * Retorna dados do usuário logado (a partir do JWT)
   */
  async me(req, res) {
    // req.user é injetado pelo middleware requireAuth
    const { id, is_temporary } = req.user;

    if (is_temporary && id === TEMP_ADMIN_ID) {
      return res.json({
        success: true,
        user: {
          id: TEMP_ADMIN_ID,
          name: 'Superadministrador',
          is_platform_admin: true,
          email: TEMP_ADMIN_EMAIL,
          role: 'Administrador',
          is_temporary: true,
          company_id: LEGACY_COMPANY_ID,
          onboarding_completed_at: new Date().toISOString(),
          avatar_url: null,
          department_id: null,
          department_name: null,
          phone: null,
        }
      });
    }

    try {
      if (!isSupabaseConfigured()) return res.status(503).json({ success: false, error: 'Banco de dados indisponível.' });

      const meColumns = isSaasTenancyEnabled()
        ? 'id, name, email, role, company_id, auth_user_id, onboarding_completed_at, department_id, avatar_url, status, is_active, is_temporary, phone, departments!users_department_id_fkey(id, name, color)'
        : 'id, name, email, role, department_id, avatar_url, status, is_active, is_temporary, phone, departments!users_department_id_fkey(id, name, color)';
      const { data, error } = await supabase
        .from('users')
        .select(meColumns)
        .eq('id', id)
        .single();

      if (error || !data || data.is_active === false) return res.status(401).json({ success: false, error: 'Usuário inativo ou inexistente.' });
      if (data && data.departments) {
        data.department_name = data.departments.name;
        data.department_color = data.departments.color;
      }
      if (data.phone) {
        if (data.phone.includes('@')) {
          // Se havia um e-mail salvo indevidamente como telefone, limpa no banco e no retorno
          supabase.from('users').update({ phone: null }).eq('id', id).catch(() => {});
          data.phone = null;
        } else {
          data.phone = sanitizePhone(data.phone);
        }
      } else {
        data.phone = null;
      }
      const publicUser = await enrichUserAccess(data);
      await userCargoService.enrichUserWithCargo(publicUser);
      return res.json({ success: true, user: publicUser });
    } catch (err) {
      console.error('Erro ao buscar usuário:', err.message);
      return res.status(401).json({ success: false, error: 'Não foi possível validar a sessão.' });
    }
  }

  async completeOnboarding(req, res) {
    if (!isSaasTenancyEnabled()) return res.status(503).json({ success: false, error: 'Onboarding persistente depende da migração SaaS.' });
    if (req.user.is_temporary) return res.json({ success: true, completed_at: new Date().toISOString() });
    const completedAt = new Date().toISOString();
    const { error } = await supabase.from('users').update({ onboarding_completed_at: completedAt }).eq('id', req.user.id);
    if (error) return res.status(500).json({ success: false, error: 'Não foi possível salvar o progresso.' });
    return res.json({ success: true, completed_at: completedAt });
  }

  /** PUT /api/auth/profile — o e-mail de login nunca é alterado aqui. */
  async updateProfile(req, res) {
    const { id, is_temporary } = req.user;
    if (is_temporary || id === TEMP_ADMIN_ID) {
      return res.status(400).json({ success: false, error: 'Crie um administrador definitivo antes de editar o perfil.' });
    }
    if (!isSupabaseConfigured()) return res.status(503).json({ success: false, error: 'Banco de dados indisponível.' });

    const name = String(req.body?.name || '').trim().replace(/\s+/g, ' ');
    const rawPhone = String(req.body?.phone || '').trim();
    let phone = null;
    if (rawPhone && !rawPhone.includes('@')) {
      const digits = rawPhone.replace(/\D/g, '');
      if (digits.length === 11 && digits[2] === '9') {
        phone = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
      } else if (digits.length > 0) {
        return res.status(400).json({ success: false, error: 'O telefone deve estar no formato (00) 90000-0000 com o 9 obrigatório.' });
      }
    }
    const avatar = req.body?.avatar_url;
    const currentPassword = String(req.body?.current_password || '');
    const newPassword = String(req.body?.new_password || '');

    if (name.length < 3 || name.length > 100 || !name.includes(' ')) {
      return res.status(400).json({ success: false, error: 'Informe nome e sobrenome.' });
    }
    const updates = { name, phone };
    if (avatar === null || avatar === '') {
      updates.avatar_url = null;
    } else if (avatar !== undefined) {
      const match = String(avatar).match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match || Buffer.byteLength(match[2], 'base64') > 512 * 1024) {
        return res.status(400).json({ success: false, error: 'Foto inválida ou maior que 512 KB.' });
      }
      updates.avatar_url = avatar;
    }

    try {
      if (req.body?.cargo !== undefined) {
        await userCargoService.setUserCargo(id, req.body.cargo);
      }
      if (newPassword) {
        if (newPassword.length < 8) return res.status(400).json({ success: false, error: 'A nova senha deve ter ao menos 8 caracteres.' });
        if (!currentPassword) return res.status(400).json({ success: false, error: 'Informe a senha atual.' });
        const { data: current, error: currentError } = await supabase.from('users').select('password_hash').eq('id', id).single();
        if (currentError || !current || !(await bcrypt.compare(currentPassword, current.password_hash || ''))) {
          return res.status(400).json({ success: false, error: 'A senha atual está incorreta.' });
        }
        updates.password_hash = await bcrypt.hash(newPassword, 12);
      }
      const { error } = await supabase.from('users').update(updates).eq('id', id);
      if (error) throw error;
      if (updates.password_hash) {
        const { stampCredentialsChanged } = require('../middleware/auth.middleware');
        await stampCredentialsChanged(id);
      }
      const refreshedColumns = isSaasTenancyEnabled()
        ? 'id, name, email, role, company_id, auth_user_id, onboarding_completed_at, department_id, avatar_url, status, is_active, is_temporary, phone, departments!users_department_id_fkey(id, name, color)'
        : 'id, name, email, role, department_id, avatar_url, status, is_active, is_temporary, phone, departments!users_department_id_fkey(id, name, color)';
      const { data: refreshed, error: readError } = await supabase
        .from('users')
        .select(refreshedColumns)
        .eq('id', id)
        .single();
      if (readError || !refreshed) throw readError || new Error('Usuário não encontrado.');
      refreshed.department_name = refreshed.departments?.name || null;
      refreshed.department_color = refreshed.departments?.color || null;
      refreshed.phone = sanitizePhone(refreshed.phone);
      const publicUser = await enrichUserAccess(refreshed);
      await userCargoService.enrichUserWithCargo(publicUser);
      if (updates.password_hash) {
        req.app.get('io')?.in(`user:${id}`).disconnectSockets(true);
        issueSession(res, publicUser);
      }
      global.broadcastOnlineUsers?.();
      return res.json({ success: true, user: publicUser });
    } catch (err) {
      console.error('Erro ao atualizar perfil:', err.message);
      return res.status(500).json({ success: false, error: 'Não foi possível atualizar o perfil.' });
    }
  }

  /**
   * POST /api/auth/logout
   */
  async logout(req, res) {
    const token = readSessionCookie(req);
    let session;
    try {
      if (token) session = verifySession(token);
    } catch (_) {
      // Sessões expiradas também precisam ter o cookie removido.
    }
    if (session?.jti) {
      try {
        await revokeSession(session);
        const disconnect = () => req.app.get('io')?.in(`session:${session.jti}`).disconnectSockets(true);
        if (session.company_id) runWithTenant(session, disconnect);
        else disconnect();
      } catch (error) {
        console.error('Falha ao revogar sessão:', error.message);
        return res.status(503).json({ success: false, error: 'Não foi possível encerrar a sessão. Tente novamente.' });
      }
    }
    clearSessionCookie(res);
    return res.json({ success: true, message: 'Logout realizado com sucesso.' });
  }
}

module.exports = new AuthController();
module.exports.initTempAdmin = initTempAdmin;
module.exports.destroyTempAdmin = destroyTempAdmin;
module.exports.TEMP_ADMIN_ID = TEMP_ADMIN_ID;
module.exports.TEMP_ADMIN_EMAIL = TEMP_ADMIN_EMAIL;
module.exports.isTempAdminActive = isTempAdminActive;
