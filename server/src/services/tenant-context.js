const { AsyncLocalStorage } = require('node:async_hooks');

const storage = new AsyncLocalStorage();
const LEGACY_COMPANY_ID = '00000000-0000-4000-8000-000000000001';

function getTenantContext() {
  return storage.getStore() || null;
}

function getCompanyId() {
  return getTenantContext()?.companyId || null;
}

function runWithTenant(user, callback) {
  const companyId = user?.company_id || (user?.is_temporary ? LEGACY_COMPANY_ID : null);
  if (!companyId) throw new Error('Authenticated user has no company scope');
  return storage.run({ companyId, userId: user.id }, callback);
}

function runAsProvisioner(callback) {
  return storage.run({ provisioner: true }, callback);
}

module.exports = { LEGACY_COMPANY_ID, getTenantContext, getCompanyId, runWithTenant, runAsProvisioner };
