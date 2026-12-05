const express = require('express');
const { rawSupabase, isSaasTenancyEnabled } = require('../config/supabase');

const router = express.Router();
const pageSize = 50;

async function list(req, res) {
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) {
    return res.status(400).json({ error: 'Página inválida.' });
  }
  const companyId = req.params.companyId;
  if (companyId && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(companyId)) {
    return res.status(400).json({ error: 'Empresa inválida.' });
  }
  if (!rawSupabase || !isSaasTenancyEnabled()) {
    return res.status(503).json({ error: 'O diretório de empresas está indisponível.' });
  }
  try {
    const query = companyId
      ? rawSupabase.from('users').select('id,name,email,role,created_at,is_active', { count: 'exact' }).eq('company_id', companyId)
      : rawSupabase.from('companies').select('id,name,created_at', { count: 'exact' });
    const offset = (page - 1) * pageSize;
    const { data, count, error } = await query.order('created_at', { ascending: false }).order('id').range(offset, offset + pageSize - 1);
    if (error) throw error;
    return res.json({ items: data, hasNext: offset + data.length < count });
  } catch (error) {
    console.error('Falha ao consultar diretório de empresas:', error.message);
    return res.status(503).json({ error: 'Não foi possível carregar o diretório.' });
  }
}

router.get('/companies', list);
router.get('/companies/:companyId/users', list);
module.exports = router;
