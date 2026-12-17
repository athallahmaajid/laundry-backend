const express = require('express');
const supabase = require('../config/supabase');
const {
  serializeOrder,
  serializeExpense,
  isMissingTableError,
  DATABASE_NOT_READY_MESSAGE,
} = require('../utils/orders');

const router = express.Router();

function sendDatabaseError(res, error, context) {
  console.error(`${context}:`, error);
  if (isMissingTableError(error)) {
    return res.status(503).json({ message: DATABASE_NOT_READY_MESSAGE });
  }
  return res.status(500).json({ message: context });
}

// GET /api/orders -> daftar semua pesanan, terbaru lebih dulu
router.get('/orders', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return sendDatabaseError(res, error, 'Gagal mengambil daftar pesanan.');
    return res.json({ data: (data || []).map(serializeOrder) });
  } catch (err) {
    console.error('Error daftar pesanan:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

// PATCH /api/orders/:id -> perbarui status pengambilan pesanan
router.patch('/orders/:id', async (req, res) => {
  try {
    const { collected } = req.body ?? {};
    if (typeof collected !== 'boolean') {
      return res.status(400).json({ message: 'Field collected harus berupa boolean.' });
    }

    const orderCode = req.params.id;
    const { data: existing, error: findError } = await supabase
      .from('orders')
      .select('order_code, collected, collected_at')
      .eq('order_code', orderCode)
      .maybeSingle();

    if (findError) return sendDatabaseError(res, findError, 'Gagal mengambil pesanan.');
    if (!existing) return res.status(404).json({ message: 'Pesanan tidak ditemukan.' });

    const update = {
      collected,
      collected_at: collected
        ? (existing.collected && existing.collected_at) || new Date().toISOString()
        : null,
    };

    const { data, error } = await supabase
      .from('orders')
      .update(update)
      .eq('order_code', orderCode)
      .select('*')
      .single();

    if (error) return sendDatabaseError(res, error, 'Gagal memperbarui status pesanan.');

    return res.json({
      message: collected
        ? 'Pesanan ditandai sudah diambil.'
        : 'Status pesanan diubah menjadi belum diambil.',
      data: serializeOrder(data),
    });
  } catch (err) {
    console.error('Error ubah status pesanan:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

// GET /api/expenses -> daftar semua pengeluaran, terbaru lebih dulu
router.get('/expenses', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return sendDatabaseError(res, error, 'Gagal mengambil daftar pengeluaran.');
    return res.json({ data: (data || []).map(serializeExpense) });
  } catch (err) {
    console.error('Error daftar pengeluaran:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

module.exports = router;
