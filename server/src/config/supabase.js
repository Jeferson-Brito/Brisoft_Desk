// ==========================================================================
// BRISOFT DESK - SUPABASE CLIENT CONFIGURATION
// ==========================================================================

const { createClient } = require('@supabase/supabase-js');
const { getCompanyId } = require('../services/tenant-context');
require('dotenv').config();

// Polyfill para WebSocket exigido pelo Supabase Client no Node.js 20
if (!globalThis.WebSocket) {
  globalThis.WebSocket = require('ws');
}

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';
const saasTenancyEnabled = String(process.env.SAAS_TENANCY_ENABLED || '').toLowerCase() === 'true';

let rawSupabase = null;
let supabase = null;
let publicAuthClient = null;

const TENANT_TABLES = new Set([
  'users', 'departments', 'clients', 'contacts', 'supervisor_departments',
  'tickets', 'ticket_collaborators', 'messages', 'contact_notes', 'ratings',
  'avaliacoes', 'performance_monthly_snapshots', 'quick_messages', 'system_settings',
  'internal_conversations', 'internal_conversation_participants', 'internal_messages'
]);

function addCompanyId(row, companyId) {
  const add = (record) => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return record;
    if (record.company_id && String(record.company_id) !== String(companyId)) {
      throw new Error('A record cannot be assigned to another company');
    }
    return { ...record, company_id: companyId };
  };
  return Array.isArray(row) ? row.map(add) : add(row);
}

function scopeBuilder(builder, table) {
  if (!saasTenancyEnabled || !TENANT_TABLES.has(table)) return builder;
  return new Proxy(builder, {
    get(target, property) {
      if (['select', 'insert', 'upsert', 'update', 'delete'].includes(property)) {
        return (...args) => {
          const companyId = getCompanyId();
          if (!companyId) throw new Error(`Refusing unscoped access to tenant table "${table}"`);
          if (property === 'select') return target.select(...args).eq('company_id', companyId);
          if (property === 'insert') return target.insert(addCompanyId(args[0], companyId), ...args.slice(1));
          if (property === 'upsert') {
            const options = { ...(args[1] || {}) };
            const conflict = String(options.onConflict || '');
            if (conflict && !conflict.split(',').includes('company_id')) options.onConflict = `company_id,${conflict}`;
            return target.upsert(addCompanyId(args[0], companyId), options, ...args.slice(2));
          }
          if (property === 'update') return target.update(addCompanyId(args[0], companyId), ...args.slice(1)).eq('company_id', companyId);
          return target.delete(...args).eq('company_id', companyId);
        };
      }
      const value = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
}

if (supabaseUrl && supabaseKey && !supabaseUrl.includes('seu-projeto')) {
  rawSupabase = createClient(supabaseUrl, supabaseKey);
  supabase = new Proxy(rawSupabase, {
    get(target, property) {
      if (property === 'from') return (table) => scopeBuilder(target.from(table), table);
      const value = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
  if (supabaseAnonKey) {
    publicAuthClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
  }
  console.log('✅ Supabase conectado com sucesso!');
} else {
  console.warn('⚠️ SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY não configurados. Operando em modo de memória/mock.');
}

module.exports = {
  supabase,
  rawSupabase,
  publicAuthClient,
  getPublicAuthConfig: () => ({ url: supabaseUrl, anonKey: supabaseAnonKey }),
  isSaasTenancyEnabled: () => saasTenancyEnabled,
  isSupabaseConfigured: () => !!supabase
};
