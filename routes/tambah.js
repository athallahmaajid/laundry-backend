const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');

const SERVICE_RATES = {
  'damp-wash': { label: 'Cuci lembab', rate: 10000, packageWeight: 7 },
  'dry-wash': { label: 'Cuci kering', rate: 20000, packageWeight: 7 },
  'dry-fold': { label: 'Cuci kering + lipat', rate: 24000, packageWeight: 7 },
  ironing: { label: 'Setrika', rate: 4500 },
  complete: { label: 'Komplit', rate: 5500 },
};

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

    const total = Math.round(
      service.packageWeight
        ? (parsedWeight * service.rate) / service.packageWeight
        : parsedWeight * service.rate
    );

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
      return res.status(400).json({ message: error.message });
    }

    return res.status(201).json({
      message: `Pesanan ${data.order_code} berhasil disimpan.`,
      data: {
        id: data.order_code,
        name: data.customer_name,
        method: data.method,
        address: data.address || '',
        weight: Number(data.weight),
        service,
        total: data.total,
        collected: data.collected,
        collectedAt: data.collected_at,
        createdAt: data.created_at,
      },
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
      return res.status(400).json({ message: error.message });
    }

    return res.status(201).json({
      message: 'Pengeluaran berhasil dicatat.',
      data: {
        id: data.expense_code,
        name: data.name,
        amount: data.amount,
        note: data.note || '',
        createdAt: data.created_at,
      },
    });
  } catch (err) {
    console.error('Error tambah pengeluaran:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

module.exports = router;