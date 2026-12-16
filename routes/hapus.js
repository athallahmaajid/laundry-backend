const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');

const MAX_ID_LENGTH = 40;

// Id dari path: harus string tidak kosong, maks 40 karakter.
function readId(raw) {
  const id = typeof raw === 'string' ? raw.trim() : '';
  if (!id || id.length > MAX_ID_LENGTH) return null;
  return id;
}

// DELETE /api/orders/:id -> hapus pesanan berdasarkan order_code (contoh: BL-1234567)
router.delete('/orders/:id', async (req, res) => {
  try {
    const id = readId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: 'ID pesanan tidak valid.' });
    }

    const { data, error } = await supabase
      .from('orders')
      .delete()
      .eq('order_code', id)
      .select('order_code');

    if (error) {
      return res.status(400).json({ message: error.message });
    }
    if (!data || data.length === 0) {
      return res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
    }

    return res.json({ message: `Pesanan ${id} dihapus.` });
  } catch (err) {
    console.error('Error hapus pesanan:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

// DELETE /api/expenses/:id -> hapus pengeluaran berdasarkan expense_code (contoh: EXP-1234567)
router.delete('/expenses/:id', async (req, res) => {
  try {
    const id = readId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: 'ID pengeluaran tidak valid.' });
    }

    const { data, error } = await supabase
      .from('expenses')
      .delete()
      .eq('expense_code', id)
      .select('expense_code');

    if (error) {
      return res.status(400).json({ message: error.message });
    }
    if (!data || data.length === 0) {
      return res.status(404).json({ message: 'Pengeluaran tidak ditemukan.' });
    }

    return res.json({ message: `Pengeluaran ${id} dihapus.` });
  } catch (err) {
    console.error('Error hapus pengeluaran:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

module.exports = router;
