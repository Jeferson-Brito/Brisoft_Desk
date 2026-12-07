const { getCompanyId } = require('./tenant-context');
const { isSaasTenancyEnabled } = require('../config/supabase');

function companyRoom(companyId, room = 'company:general') {
  return `tenant:${companyId}:${room}`;
}

function createTenantSocketIO(io) {
  const blockedOperator = { emit() { return this; }, to() { return this; }, except() { return this; } };
  return new Proxy(io, {
    get(target, property) {
      if (property === 'emit') return (event, ...args) => {
        if (!isSaasTenancyEnabled()) return target.emit(event, ...args);
        const companyId = getCompanyId();
        if (!companyId) return false;
        return target.to(companyRoom(companyId)).emit(event, ...args);
      };
      if (property === 'to' || property === 'in') return (room) => {
        if (!isSaasTenancyEnabled()) return target[property](room);
        const companyId = getCompanyId();
        if (!companyId) return blockedOperator;
        return target[property](Array.isArray(room) ? room.map(name => companyRoom(companyId, name)) : companyRoom(companyId, room));
      };
      const value = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
}

module.exports = { companyRoom, createTenantSocketIO };
