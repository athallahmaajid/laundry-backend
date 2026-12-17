const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const {
  SERVICE_RATES,
  calculateTotal,
  serializeOrder,
  serializeExpense,
  isMissingTableError,
  DATABASE_NOT_READY_MESSAGE,
} = require('../utils/orders');

function sendDatabaseError(res, error, fallbackMessage) {
  if (isMissingTableError(error)) {
    return res.status(503).json({ message: DATABASE_NOT_READY_MESSAGE });
  }
  return res.status(400).json({ message: error.message || fallbackMessage });
}

// POST /api/orders -> Tambah pesanan laundry
router.post('/orders', async (req, res) => {
  try {
    const { name, method, address, weight, serviceKey } = req.body;

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanAddress = typeof address === 'string' ? address.trim() : '';
    const parsedWeight = Number.parseFloat(weight);
    const service = SERVICE_RATES[serviceKey];

    if (!cleanName || cleanName.length > 80) {
      return res.status(400).json({ message: 'Nama pelanggan wajib diisi (maks 80 karakter).' });
    }
    if (method !== 'Jemput' && method !== 'Antar') {
      return res.status(400).json({ message: 'Metode layanan harus Jemput atau Antar.' });
    }
    if (method === 'Antar' && (!cleanAddress || cleanAddress.length > 240)) {
      return res.status(400).json({ message: 'Alamat pengantaran wajib diisi untuk metode Antar.' });
    }
    if (!Number.isFinite(parsedWeight) || parsedWeight < 0.1 || parsedWeight > 500) {
      return res.status(400).json({ message: 'Berat pakaian harus antara 0.1 sampai 500 kg.' });
    }
    if (!service) {
      return res.status(400).json({ message: 'Jenis jasa tidak valid.' });
    }

    const total = calculateTotal(service, parsedWeight);
    const orderCode = `BL-${Date.now().toString().slice(-7)}`;

    const { data, error } = await supabase
      .from('orders')
      .insert([
        {
          order_code: orderCode,
          customer_name: cleanName,
          method,
          address: method === 'Antar' ? cleanAddress : null,
          weight: parsedWeight,
          service_key: serviceKey,
          service_label: service.label,
          total,
        },
      ])
      .select()
      .single();

    if (error) {
      return sendDatabaseError(res, error, 'Gagal menyimpan pesanan.');
    }

    return res.status(201).json({
      message: `Pesanan ${data.order_code} berhasil disimpan.`,
      data: serializeOrder(data),
    });
  } catch (err) {
    console.error('Error tambah pesanan:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

// POST /api/expenses -> Tambah pengeluaran harian
router.post('/expenses', async (req, res) => {
  try {
    const { name, amount, note } = req.body;

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const parsedAmount = Number.parseInt(amount, 10);
    const cleanNote = typeof note === 'string' ? note.trim() : '';

    if (!cleanName || cleanName.length > 100) {
      return res.status(400).json({ message: 'Nama pengeluaran wajib diisi (maks 100 karakter).' });
    }
    if (!Number.isSafeInteger(parsedAmount) || parsedAmount < 1 || parsedAmount > 1000000000) {
      return res.status(400).json({ message: 'Jumlah pengeluaran tidak valid.' });
    }

    const expenseCode = `EXP-${Date.now().toString().slice(-7)}`;

    const { data, error } = await supabase
      .from('expenses')
      .insert([
        {
          expense_code: expenseCode,
          name: cleanName,
          amount: parsedAmount,
          note: cleanNote || null,
        },
      ])
      .select()
      .single();

    if (error) {
      return sendDatabaseError(res, error, 'Gagal menyimpan pengeluaran.');
    }

    return res.status(201).json({
      message: 'Pengeluaran berhasil dicatat.',
      data: serializeExpense(data),
    });
  } catch (err) {
    console.error('Error tambah pengeluaran:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

module.exports = router;
