// ==========================================================================
// BRISOFT DESK - API ROUTES
// ==========================================================================

const express = require('express');
const path = require('path');
const router = express.Router();

const ticketController = require('../controllers/ticket.controller');
const ticketService = require('../services/ticket.service');
const whatsappController = require('../controllers/whatsapp.controller');
const departmentController = require('../controllers/department.controller');
const settingsController = require('../controllers/settings.controller');
const authController = require('../controllers/auth.controller');
const usersController = require('../controllers/users.controller');
const systemController = require('../controllers/system.controller');
const contactsController = require('../controllers/contacts.controller');
const quickMessageController = require('../controllers/quick-message.controller');
const notesController = require('../controllers/notes.controller');
const wallboardController = require('../controllers/wallboard.controller');
const internalChatController = require('../controllers/internal-chat.controller');
const internalChatService = require('../services/internal-chat.service');
const cloudStorage = require('../services/cloud-storage.service');
const { getCompanyId } = require('../services/tenant-context');
const { isSaasTenancyEnabled } = require('../config/supabase');
const fs = require('fs');
const { requireAuth, requireAdmin, requireSupervisorOrAdmin, loginRateLimit } = require('../middleware/auth.middleware');

// ==========================================================================
// ROTAS PÚBLICAS (sem autenticação)
// ==========================================================================
router.post('/auth/login', loginRateLimit, (req, res) => authController.login(req, res));
router.get('/auth/config', (req, res) => authController.publicAuthConfig(req, res));
router.post('/auth/sso', loginRateLimit, (req, res) => authController.sso(req, res));
router.post('/auth/logout', (req, res) => authController.logout(req, res));

// ==========================================================================
// ROTAS PROTEGIDAS (requerem JWT válido)
// ==========================================================================
function requirePlatformAdmin(req, res, next) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.user.id !== authController.TEMP_ADMIN_ID || req.user.is_temporary !== true || !authController.isTempAdminActive()) {
    return res.status(403).json({ error: 'Área exclusiva do superadministrador.' });
  }
  next();
}
router.use('/platform', requireAuth, requirePlatformAdmin, require('./platform'));

router.get('/auth/me', requireAuth, (req, res) => authController.me(req, res));
router.post('/auth/onboarding/complete', requireAuth, (req, res) => authController.completeOnboarding(req, res));
router.put('/auth/profile', requireAuth, (req, res) => authController.updateProfile(req, res));

function canAccessAttachment(filename, user) {
  if (isSaasTenancyEnabled() && !getCompanyId()) return false;
  return filename.startsWith('internal_')
    ? internalChatService.canAccessAttachment(filename, user)
    : ticketService.canAccessMedia(filename, user);
}

router.get('/media/:filename', requireAuth, async (req, res) => {
  const filename = path.basename(req.params.filename || '');
  if (!filename || filename === '.' || filename === '..' || filename !== req.params.filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return res.status(400).json({ success: false, error: 'Arquivo inválido.' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!/\.(?:jpe?g|png|webp|gif|ogg|mp3|m4a|wav|webm|mp4|mov)$/i.test(filename)) {
    res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/"/g, '')}"`);
    res.setHeader('Content-Security-Policy', "sandbox");
  }
  if (!(await canAccessAttachment(filename, req.user))) {
    return res.status(404).json({ success: false, error: 'Mídia não encontrada.' });
  }
  res.setHeader('Cache-Control', 'private, no-store');
  const localPath = cloudStorage.readableLocalMediaPath(filename);
  if (fs.existsSync(localPath)) return res.sendFile(localPath);
  const stored = await cloudStorage.downloadMedia(filename);
  if (!stored) return res.status(404).json({ success: false, error: 'Mídia não encontrada.' });
  res.type(/\.(?:jpe?g|png|webp|gif|ogg|mp3|m4a|wav|webm|mp4|mov)$/i.test(filename)
    ? path.extname(filename)
    : 'application/octet-stream');
  if (stored.buffer?.length) res.setHeader('Content-Length', stored.buffer.length);
  return res.send(stored.buffer);
});

router.get('/media/:filename/info', requireAuth, async (req, res) => {
  const filename = path.basename(req.params.filename || '');
  if (!filename || filename === '.' || filename === '..' || filename !== req.params.filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return res.status(400).json({ success: false, error: 'Arquivo inválido.' });
  }
  if (!(await canAccessAttachment(filename, req.user))) {
    return res.status(404).json({ success: false, error: 'Mídia não encontrada.' });
  }
  const size = ticketService.getMediaSize(filename);
  return res.json({ success: true, filename, size: size || 0 });
});

// Rotas de Usuários (apenas administradores)
router.get('/users', requireAuth, requireSupervisorOrAdmin, (req, res) => usersController.listUsers(req, res));
router.post('/users', requireAuth, requireAdmin, (req, res) => usersController.createUser(req, res));
router.put('/users/:id', requireAuth, requireSupervisorOrAdmin, (req, res) => usersController.updateUser(req, res));
router.delete('/users/:id', requireAuth, requireAdmin, (req, res) => usersController.deleteUser(req, res));

// Rotas de Tickets / Atendimentos
router.get('/tickets', requireAuth, (req, res) => ticketController.listTickets(req, res));
router.get('/tickets/history', requireAuth, (req, res) => ticketController.listHistory(req, res));
router.get('/tickets/:id/collaborators', requireAuth, (req, res) => ticketController.getCollaborators(req, res));
router.post('/tickets/:id/collaborators', requireAuth, (req, res) => ticketController.addCollaborator(req, res));
router.delete('/tickets/:id/collaborators/:userId', requireAuth, (req, res) => ticketController.removeCollaborator(req, res));
router.get('/tickets/:id', requireAuth, (req, res) => ticketController.getTicket(req, res));
router.get('/tickets/:id/client-history', requireAuth, (req, res) => ticketController.getClientHistory(req, res));
router.put('/tickets/:id/contact', requireAuth, (req, res) => ticketController.updateContact(req, res));
router.post('/tickets/start-conversation', requireAuth, (req, res) => ticketController.startConversation(req, res));
router.post('/tickets/send-message', requireAuth, (req, res) => ticketController.sendMessage(req, res));
router.patch('/tickets/:id/messages/:messageId', requireAuth, (req, res) => ticketController.editMessage(req, res));
router.delete('/tickets/:id/messages/:messageId', requireAuth, (req, res) => ticketController.deleteMessage(req, res));
router.post(
  '/tickets/:id/media',
  requireAuth,
  express.raw({ type: 'application/octet-stream', limit: `${Math.max(1, Number.parseInt(process.env.WHATSAPP_MAX_MEDIA_MB, 10) || 25)}mb` }),
  (req, res) => ticketController.sendMedia(req, res)
);
router.post('/tickets/assume', requireAuth, (req, res) => ticketController.assumeTicket(req, res));
router.post('/tickets/transfer', requireAuth, (req, res) => ticketController.transferTicket(req, res));
router.post('/tickets/close', requireAuth, (req, res) => ticketController.closeTicket(req, res));
router.post('/tickets/read', requireAuth, (req, res) => ticketController.markAsRead(req, res));
router.get('/dashboard/kpis', requireAuth, (req, res) => ticketController.getKpis(req, res));
router.get('/performance', requireAuth, (req, res) => ticketController.getPerformance(req, res));
router.get('/wallboard', requireAuth, (req, res) => wallboardController.getData(req, res));
router.put('/wallboard/config', requireAuth, requireAdmin, (req, res) => wallboardController.saveConfig(req, res));

// Mensagens rápidas: todos os usuários autenticados podem criar e utilizar.
router.get('/quick-messages', requireAuth, (req, res) => quickMessageController.list(req, res));
router.post('/quick-messages', requireAuth, (req, res) => quickMessageController.create(req, res));
router.put('/quick-messages/:id', requireAuth, (req, res) => quickMessageController.update(req, res));
router.delete('/quick-messages/:id', requireAuth, (req, res) => quickMessageController.remove(req, res));

// Anotações rápidas (Bloco de Notas)
router.get('/notes', requireAuth, (req, res) => notesController.list(req, res));
router.post('/notes', requireAuth, (req, res) => notesController.save(req, res));
router.put('/notes/:id', requireAuth, (req, res) => notesController.save(req, res));
router.delete('/notes/:id', requireAuth, (req, res) => notesController.remove(req, res));

// Rotas de Departamentos
router.get('/departments', requireAuth, (req, res) => departmentController.listDepartments(req, res));
router.put('/departments/order', requireAuth, requireAdmin, (req, res) => departmentController.reorderDepartments(req, res));
router.post('/departments', requireAuth, requireAdmin, (req, res) => departmentController.saveDepartment(req, res));
router.delete('/departments/:id', requireAuth, requireAdmin, (req, res) => departmentController.deleteDepartment(req, res));

// Rotas de Configurações (Settings)
router.get('/settings', requireAuth, (req, res) => settingsController.getSettings(req, res));
router.post('/settings', requireAuth, requireSupervisorOrAdmin, (req, res) => settingsController.saveSetting(req, res));

// Diagnóstico do servidor (apenas administradores)
router.get('/system/status', requireAuth, requireAdmin, (req, res) => systemController.getStatus(req, res));
router.get('/system/logs', requireAuth, requirePlatformAdmin, (req, res) => systemController.getLogs(req, res));
router.delete('/system/logs', requireAuth, requirePlatformAdmin, (req, res) => systemController.clearLogs(req, res));

// Rotas de Contatos (Clientes)
router.get('/contacts', requireAuth, (req, res) => contactsController.listContacts(req, res));
router.post('/contacts', requireAuth, (req, res) => contactsController.createContact(req, res));
router.post('/contacts/import', requireAuth, requireSupervisorOrAdmin, (req, res) => contactsController.importContacts(req, res));
router.put('/contacts/:id', requireAuth, (req, res) => contactsController.updateContact(req, res));
router.delete('/contacts/:id', requireAuth, requireAdmin, (req, res) => contactsController.deleteContact(req, res));

// Rotas do WhatsApp
router.get('/whatsapp/status', requireAuth, (req, res) => whatsappController.getStatus(req, res));
router.get('/whatsapp/accounts', requireAuth, (req, res) => whatsappController.listAccounts(req, res));
router.post('/whatsapp/accounts', requireAuth, requireSupervisorOrAdmin, (req, res) => whatsappController.createAccount(req, res));
router.patch('/whatsapp/accounts/:id', requireAuth, requireSupervisorOrAdmin, (req, res) => whatsappController.updateAccount(req, res));
router.put('/whatsapp/accounts/:id', requireAuth, requireSupervisorOrAdmin, (req, res) => whatsappController.updateAccount(req, res));
router.post('/whatsapp/accounts/:id/connect', requireAuth, requireSupervisorOrAdmin, (req, res) => whatsappController.connectAccount(req, res));
router.post('/whatsapp/accounts/:id/disconnect', requireAuth, requireSupervisorOrAdmin, (req, res) => whatsappController.disconnectAccount(req, res));
router.delete('/whatsapp/accounts/:id', requireAuth, requireSupervisorOrAdmin, (req, res) => whatsappController.removeAccount(req, res));

// ==========================================================================
// CHAT INTERNO DA EMPRESA (100% independente do WhatsApp)
// ==========================================================================
function requireChatResource(param, isMessage = false) {
  return async (req, res, next) => {
    try {
      const id = req.params[param];
      const allowed = isMessage
        ? await internalChatService.canAccessMessage(id, req.user)
        : await internalChatService.canAccessConversation(id, req.user);
      if (allowed) return next();
      return res.status(404).json({ success: false, error: 'Recurso não encontrado.' });
    } catch (error) {
      return next(error);
    }
  };
}

const requireChatConversation = requireChatResource('id');
const requireChatMessage = requireChatResource('id', true);
router.get('/internal-chat/conversations', requireAuth, (req, res) => internalChatController.listConversations(req, res));
router.get('/internal-chat/members', requireAuth, (req, res) => internalChatController.listTeamMembers(req, res));
router.get('/internal-chat/conversations/:id/messages', requireAuth, requireChatConversation, (req, res) => internalChatController.getMessages(req, res));
router.post('/internal-chat/conversations/:id/messages', requireAuth, requireChatConversation, (req, res) => internalChatController.sendMessage(req, res));
router.post(
  '/internal-chat/conversations/:id/media',
  requireAuth,
  requireChatConversation,
  express.raw({ type: 'application/octet-stream', limit: '25mb' }),
  (req, res) => internalChatController.sendMedia(req, res)
);
router.post('/internal-chat/direct/:targetUserId', requireAuth, (req, res) => internalChatController.startDirectChat(req, res));
router.post('/internal-chat/channels', requireAuth, (req, res) => internalChatController.createChannel(req, res));
router.put('/internal-chat/channels/:id', requireAuth, requireChatConversation, (req, res) => internalChatController.updateChannel(req, res));
router.delete('/internal-chat/channels/:id', requireAuth, requireChatConversation, (req, res) => internalChatController.deleteChannel(req, res));
router.post('/internal-chat/channels/:id/leave', requireAuth, requireChatConversation, (req, res) => internalChatController.leaveChannel(req, res));
router.post('/internal-chat/channels/:id/sub-owner/:targetUserId', requireAuth, requireChatConversation, (req, res) => internalChatController.toggleSubOwner(req, res));
router.get('/internal-chat/conversations/:id/details', requireAuth, requireChatConversation, (req, res) => internalChatController.getConversationDetails(req, res));
router.post('/internal-chat/conversations/:id/read', requireAuth, requireChatConversation, (req, res) => internalChatController.markAsRead(req, res));
router.post('/internal-chat/messages/:id/reactions', requireAuth, requireChatMessage, (req, res) => internalChatController.toggleReaction(req, res));
router.post('/internal-chat/messages/:id/pin', requireAuth, requireChatMessage, (req, res) => internalChatController.togglePinMessage(req, res));
router.put('/internal-chat/messages/:id', requireAuth, requireChatMessage, (req, res) => internalChatController.editMessage(req, res));
router.delete('/internal-chat/messages/:id', requireAuth, requireChatMessage, (req, res) => internalChatController.deleteMessage(req, res));

module.exports = router;
