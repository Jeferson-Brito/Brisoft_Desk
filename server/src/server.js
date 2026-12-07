// ==========================================================================
// BRISOFT DESK - MAIN SERVER ENTRYPOINT
// Express + Socket.io + WhatsApp Web Service
// ==========================================================================

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
require('dotenv').config();
const { installConsoleCapture } = require('./services/log.service');
installConsoleCapture();

const apiRoutes = require('./routes/api');
const whatsappService = require('./services/whatsapp.service');
const internalChatService = require('./services/internal-chat.service');
const ticketService = require('./services/ticket.service');
const { initTempAdmin } = require('./controllers/auth.controller');
const { resolveAuthenticatedUser } = require('./middleware/auth.middleware');
const { supabase, rawSupabase, isSupabaseConfigured, isSaasTenancyEnabled } = require('./config/supabase');
const { runWithTenant } = require('./services/tenant-context');
const { companyRoom, createTenantSocketIO } = require('./services/tenant-socket');
const { isSameOrigin, readSessionCookie, verifySession, purgeExpiredRevocations } = require('./services/session.service');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET é obrigatório e deve ter pelo menos 32 caracteres. Configure server/.env.');
}
if (process.env.NODE_ENV === 'production') {
  for (const key of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
    if (!process.env[key]) throw new Error(`${key} é obrigatório em produção.`);
  }
  if (!isSaasTenancyEnabled()) throw new Error('O isolamento por empresa é obrigatório em produção.');
}

process.on('uncaughtException', (err) => {
  console.error('❌ Erro fatal do servidor:', err);
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  console.error('❌ Promise rejeitada sem tratamento:', reason);
});

const path = require('path');

const app = express();
const server = http.createServer(app);
app.disable('x-powered-by');
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

// O cadastro por e-mail usa o Supabase Auth diretamente pelo navegador.
// Libere somente a origem configurada do projeto, sem abrir connect-src para qualquer host.
const supabaseConnectOrigin = (() => {
  try {
    return new URL(process.env.SUPABASE_URL || '').origin;
  } catch {
    return '';
  }
})();

// Configuração do CORS e Socket.io
const allowedOrigins = (process.env.ALLOWED_ORIGINS || process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 3000}`)
  .split(',').map(origin => origin.trim()).filter(Boolean);
const corsOptions = { origin: allowedOrigins, methods: ['GET', 'POST', 'PUT', 'DELETE'] };

const io = new Server(server, {
  allowRequest: (req, callback) => callback(null, !req.headers.origin || isSameOrigin(req)),
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST']
  }
});
const tenantIO = createTenantSocketIO(io);
setInterval(() => purgeExpiredRevocations().catch(error => {
  console.warn('Falha ao limpar sessões expiradas:', error.message);
}), 60 * 60 * 1000).unref();

app.use(cors(corsOptions));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), microphone=(self)');
  res.setHeader('Content-Security-Policy', `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' https://cdnjs.cloudflare.com https://fonts.gstatic.com https://cdn.jsdelivr.net data:; img-src 'self' data: blob: https:; media-src 'self' blob:; connect-src 'self' ws: wss:${supabaseConnectOrigin ? ` ${supabaseConnectOrigin}` : ''}; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'`);
  if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

const apiRateLimits = new Map();
const RATE_WINDOW_MS = 5 * 60 * 1000; // janela de 5 minutos
const RATE_LIMIT = 900;               // máximo de requisições por janela

// Limpeza proativa a cada 60s — impede crescimento ilimitado do mapa
// mesmo em cenários de muitos IPs distintos (ataque distribuído)
const rateLimitCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of apiRateLimits) {
    if (now - entry.startedAt >= RATE_WINDOW_MS) apiRateLimits.delete(key);
  }
}, 60 * 1000);
rateLimitCleanup.unref?.(); // não impede o processo de encerrar

app.use('/api', (req, res, next) => {
  if (req.path === '/health') return next();
  const now = Date.now();
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const key = ip;
  const current = apiRateLimits.get(key);
  const entry = !current || now - current.startedAt >= RATE_WINDOW_MS ? { startedAt: now, count: 0 } : current;
  entry.count += 1;
  apiRateLimits.set(key, entry);
  res.setHeader('RateLimit-Limit', String(RATE_LIMIT));
  res.setHeader('RateLimit-Remaining', String(Math.max(0, RATE_LIMIT - entry.count)));
  if (entry.count > RATE_LIMIT) return res.status(429).json({ success: false, error: 'Muitas requisições. Aguarde alguns minutos.' });
  return next();
});
app.use('/api', (req, res, next) => {
  const safeMethod = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (!safeMethod && (req.headers.origin || req.headers['sec-fetch-site'] === 'cross-site' || readSessionCookie(req)) && !isSameOrigin(req)) {
    return res.status(403).json({ success: false, error: 'Origem da solicitação inválida.' });
  }
  return next();
});
app.use(express.json({ limit: '1mb' }));
// Cria pasta para armazenar mídias do WhatsApp se não existir
const fs = require('fs');
const mediaStoragePath = path.join(__dirname, '../public/media');
if (!fs.existsSync(mediaStoragePath)) {
  fs.mkdirSync(mediaStoragePath, { recursive: true });
}

// Serve o frontend Vue 3 (build de produção)
const clientDistPath = path.join(__dirname, '../../client/dist');
app.use(express.static(clientDistPath));

// Guarda instância do Socket.io no app Express
app.set('io', tenantIO);
whatsappService.setIO(tenantIO);
internalChatService.setIO(tenantIO);

// Rotas da API
app.use('/api', apiRoutes);

app.get('/api/health', async (req, res) => {
  let database = 'not_configured';
  if (isSupabaseConfigured()) {
    const checks = await Promise.all([
      rawSupabase.from('system_settings').select('key', { head: true }).limit(1),
      rawSupabase.from('revoked_sessions').select('id', { head: true }).limit(1)
    ]);
    database = checks.some(result => result.error) ? 'degraded' : 'online';
  }
  return res.status(database === 'degraded' ? 503 : 200).json({ app: 'Brisoft Desk', status: database === 'degraded' ? 'degraded' : 'online', database });
});

// SPA Fallback para Vue Router (HTML5 History Mode)
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/media') || req.path.startsWith('/socket.io')) {
    return next();
  }
  return res.sendFile(path.join(clientDistPath, 'index.html'));
});

io.use((socket, next) => {
  const token = readSessionCookie(socket.request);
  if (!token) return next(new Error('Não autenticado'));
  resolveAuthenticatedUser(token)
    .then((user) => {
      socket.user = user;
      const decoded = verifySession(token);
      socket.sessionId = decoded.jti;
      if (decoded?.exp) {
        const remainingMs = Math.max(0, decoded.exp * 1000 - Date.now());
        socket.authExpiryTimer = setTimeout(() => {
          socket.emit('session_expired');
          socket.disconnect(true);
        }, remainingMs);
      }
      next();
    })
    .catch(() => next(new Error('Sessão inválida ou expirada')));
});

let lastSeenMap = {};

async function initLastSeen() {
  if (isSupabaseConfigured()) {
    try {
      const companyIds = isSaasTenancyEnabled()
        ? (await rawSupabase.from('companies').select('id')).data?.map(row => row.id) || []
        : [null];
      for (const companyId of companyIds) {
        const load = async () => {
          const { data } = await supabase.from('system_settings').select('value').eq('key', 'user_last_seen').maybeSingle();
          if (data?.value && typeof data.value === 'object') Object.assign(lastSeenMap, data.value);
          const { data: recentMsgs } = await supabase.from('internal_messages').select('sender_id, created_at').order('created_at', { ascending: false }).limit(200);
          if (Array.isArray(recentMsgs)) {
            for (const message of recentMsgs) if (message.sender_id && !lastSeenMap[message.sender_id]) lastSeenMap[message.sender_id] = message.created_at;
          }
        };
        if (companyId) await runWithTenant({ id: '__system__', company_id: companyId }, load);
        else await load();
      }
    } catch (_) {}
  }
  internalChatService.setLastSeenMap(lastSeenMap);
}

const saveLastSeenTimeouts = new Map();
function persistLastSeen(companyId = null) {
  internalChatService.setLastSeenMap(lastSeenMap);
  const timeoutKey = companyId || 'legacy';
  if (saveLastSeenTimeouts.has(timeoutKey)) clearTimeout(saveLastSeenTimeouts.get(timeoutKey));
  const timeout = setTimeout(async () => {
    if (isSupabaseConfigured()) {
      try {
        const save = async () => {
          let tenantLastSeen = lastSeenMap;
          if (isSaasTenancyEnabled()) {
            const { data: users } = await supabase.from('users').select('id');
            const tenantIds = new Set((users || []).map(user => user.id));
            tenantLastSeen = Object.fromEntries(Object.entries(lastSeenMap).filter(([userId]) => tenantIds.has(userId)));
          }
          await supabase.from('system_settings').upsert({ key: 'user_last_seen', value: tenantLastSeen, updated_at: new Date().toISOString() }, { onConflict: 'key' });
        };
        if (isSaasTenancyEnabled() && companyId) await runWithTenant({ id: '__system__', company_id: companyId }, save);
        else if (!isSaasTenancyEnabled()) await save();
      } catch (_) {}
    }
    saveLastSeenTimeouts.delete(timeoutKey);
  }, 2000);
  saveLastSeenTimeouts.set(timeoutKey, timeout);
  timeout.unref?.();
}

// Socket.io Connection Handler
async function broadcastOnlineUsers() {
  try {
    const sockets = await io.fetchSockets();
    const tenantGroups = new Map();
    for (const s of sockets) {
      if (!s.user?.id) continue;
      const companyId = isSaasTenancyEnabled() ? (s.user.company_id || 'legacy') : 'all';
      if (!tenantGroups.has(companyId)) tenantGroups.set(companyId, new Map());
      const group = tenantGroups.get(companyId);
      group.set(s.user.id, { id: s.user.id, name: s.user.name, role: s.user.role, avatar_url: s.user.avatar_url || null });
    }

    for (const [companyId, userMap] of tenantGroups) {
      const realUserIds = [...userMap.keys()].filter(id => id !== '__temp_admin__');
      if (realUserIds.length && isSupabaseConfigured()) {
        try {
          let query = rawSupabase.from('users').select('id, name, role, avatar_url').in('id', realUserIds);
          if (isSaasTenancyEnabled()) query = query.eq('company_id', companyId);
          const { data: dbUsers, error } = await query;
          if (!error && Array.isArray(dbUsers)) {
            for (const u of dbUsers) {
              const entry = userMap.get(u.id);
              if (entry) Object.assign(entry, { name: u.name || entry.name, role: u.role || entry.role, avatar_url: u.avatar_url || entry.avatar_url });
            }
          }
        } catch (_) {}
      }
      const users = [...userMap.values()];
      const lastSeenForTenant = Object.fromEntries(users.map(u => [u.id, lastSeenMap[u.id]]).filter(([, value]) => value));
      const payload = { count: users.length, users, last_seen: lastSeenForTenant };
      if (isSaasTenancyEnabled()) io.to(companyRoom(companyId)).emit('online_users', payload);
      else io.emit('online_users', payload);
    }
  } catch (_) {}
}

global.broadcastOnlineUsers = broadcastOnlineUsers;

io.on('connection', (socket) => {
  console.log(`🔌 Cliente conectado via WebSocket: ${socket.id}`);

  const companyId = socket.user.company_id || 'legacy';
  const scopedRoom = (name) => isSaasTenancyEnabled() ? companyRoom(companyId, name) : name;
  socket.join(scopedRoom(`user:${socket.user.id}`));
  if (socket.sessionId) socket.join(scopedRoom(`session:${socket.sessionId}`));
  socket.join(scopedRoom('company:general'));
  const socketDepartments = [...new Set([...(socket.user.department_ids || []), socket.user.department_id].filter(Boolean))];
  socketDepartments.forEach(departmentId => socket.join(scopedRoom(`department:${departmentId}`)));
  if (socket.user.role === 'Supervisor') {
    socketDepartments.forEach(departmentId => socket.join(scopedRoom(`supervisor-department:${departmentId}`)));
  }
  if (socket.user.role === 'Administrador') socket.join(scopedRoom('admins'));

  // Indicador de digitação no chat interno
  let lastTypingAt = 0;
  socket.on('internal_typing', async (data) => {
    if (typeof data?.conversationId !== 'string' || data.conversationId.length > 36 || Date.now() - lastTypingAt < 500) return;
    lastTypingAt = Date.now();
    const notify = async () => {
      if (!await internalChatService.canAccessConversation(data.conversationId, socket.user)) return;
      await internalChatService.broadcastEvent(data.conversationId, 'internal_user_typing', {
        conversationId: data.conversationId, userId: socket.user.id,
        userName: socket.user.name, isTyping: data.isTyping === true
      });
    };
    try {
      if (socket.user.company_id) await runWithTenant(socket.user, notify);
      else if (!isSaasTenancyEnabled()) await notify();
    } catch (error) {
      console.warn('Falha ao validar o indicador de digitação:', error.message);
    }
  });

  // Envia status atual do WhatsApp assim que o cliente conecta
  if (isSaasTenancyEnabled() && socket.user.company_id) {
    runWithTenant(socket.user, () => socket.emit('whatsapp_status', whatsappService.getStatusForUser(socket.user)));
  } else {
    socket.emit('whatsapp_status', whatsappService.getStatusForUser(socket.user));
  }

  // Transmite lista e total de usuários online
  broadcastOnlineUsers();

  socket.on('disconnect', () => {
    if (socket.authExpiryTimer) clearTimeout(socket.authExpiryTimer);
    console.log(`❌ Cliente desconectado: ${socket.id}`);
    const userId = socket.user?.id;
    setTimeout(async () => {
      if (userId && userId !== '__temp_admin__') {
        const sockets = await io.fetchSockets();
        const companyId = socket.user.company_id || 'legacy';
        const stillConnected = sockets.some(s => s.user?.id === userId && (s.user?.company_id || 'legacy') === companyId);
        if (!stillConnected) {
          lastSeenMap[userId] = new Date().toISOString();
          persistLastSeen(companyId === 'legacy' ? null : companyId);
        }
      }
      broadcastOnlineUsers();
    }, 500);
  });
});

// Inicialização do Servidor
const PORT = process.env.PORT || 3000;
let businessHoursTimer = null;
let disconnectCleanupTimer = null;
async function startServer() {
  await initTempAdmin();
  await initLastSeen();
  server.listen(PORT, process.env.BRISOFT_LISTEN_HOST || undefined, () => {
  const listeningPort = server.address().port;
  if (PORT === '0' && process.env.BRISOFT_LISTEN_HOST === '127.0.0.1') {
    allowedOrigins.push(`http://127.0.0.1:${listeningPort}`);
  }
  process.send?.({ type: 'listening', port: listeningPort });
  console.log('====================================================');
  console.log(`🚀 BRISOFT DESK SERVER RODANDO NA PORTA ${listeningPort}`);
  console.log(`🌐 API Endpoint: http://${process.env.BRISOFT_LISTEN_HOST || 'localhost'}:${listeningPort}`);
  console.log('====================================================');

  // Inicia conexão do WhatsApp automaticamente se configurado
  if (process.env.WHATSAPP_AUTO_RECONNECT !== 'false') {
    whatsappService.initializeAll();
  }
  if (process.env.BRISOFT_TICKET_JOBS === 'false') return;
  const runCompanyJobs = async (job) => {
    if (!isSaasTenancyEnabled()) return job();
    const { data: companies, error } = await rawSupabase.from('companies').select('id');
    if (error) throw error;
    let total = 0;
    for (const company of companies || []) {
      const count = await runWithTenant({ id: '__system__', company_id: company.id }, job);
      total += Number(count) || 0;
    }
    return total;
  };
  const releaseReserved = () => runCompanyJobs(() => ticketService.releaseScheduledTickets(tenantIO, whatsappService))
    .then(count => { if (count) console.log(`🕒 ${count} atendimento(s) liberado(s) no início do expediente.`); })
    .catch(error => console.warn(`Falha na liberação de atendimentos reservados: ${error.message}`));
  releaseReserved();
  businessHoursTimer = setInterval(releaseReserved, 30 * 1000);
  businessHoursTimer.unref?.();

  // Limpeza periódica de atendimentos expirados por desconexão do WhatsApp
  const cleanupDisconnected = () => runCompanyJobs(() => ticketService.cleanupExpiredDisconnectedTickets(tenantIO, whatsappService))
    .catch(err => console.warn(`Falha na limpeza periódica de atendimentos expirados: ${err.message}`));
  cleanupDisconnected();
  disconnectCleanupTimer = setInterval(cleanupDisconnected, 60 * 1000);
  disconnectCleanupTimer.unref?.();
  });
}

startServer().catch((error) => {
  console.error('❌ Falha ao iniciar servidor:', error);
  process.exit(1);
});

async function gracefulShutdown(signal) {
  console.log(`Encerramento solicitado (${signal}). Salvando sessões...`);
  let backupTimeout;
  if (businessHoursTimer) clearInterval(businessHoursTimer);
  if (disconnectCleanupTimer) clearInterval(disconnectCleanupTimer);
  try {
    await whatsappService.messageQueue?.whenIdle?.(4000);
    await whatsappService.closeAllSockets(signal);
  } catch (err) {
    console.warn('Erro ao fechar sockets no shutdown:', err.message);
  }
  await Promise.race([
    whatsappService.backupAllSessions(),
    new Promise(resolve => {
      backupTimeout = setTimeout(() => {
        console.warn('Tempo limite do backup final atingido; continuando o encerramento.');
        resolve();
      }, 7000);
    })
  ]).catch(error => console.warn(`Backup final incompleto: ${error.message}`));
  clearTimeout(backupTimeout);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}

process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGINT', () => gracefulShutdown('SIGINT'));
