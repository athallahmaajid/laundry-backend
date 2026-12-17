const SERVICE_RATES = {
  'damp-wash': { label: 'Cuci lembab', rate: 10000, packageWeight: 7 },
  'dry-wash': { label: 'Cuci kering', rate: 20000, packageWeight: 7 },
  'dry-fold': { label: 'Cuci kering + lipat', rate: 24000, packageWeight: 7 },
  ironing: { label: 'Setrika', rate: 4500 },
  complete: { label: 'Komplit', rate: 5500 },
};

const calculateTotal = (service, weight) =>
  Math.round(
    service.packageWeight
      ? (weight * service.rate) / service.packageWeight
      : weight * service.rate,
  );

const resolveService = (serviceKey, fallbackLabel) =>
  SERVICE_RATES[serviceKey] || { label: fallbackLabel, rate: 0 };

const serializeOrder = (row) => ({
  id: row.order_code,
  name: row.customer_name,
  method: row.method,
  address: row.address || '',
  weight: Number(row.weight),
  service: resolveService(row.service_key, row.service_label),
  total: Number(row.total),
  collected: Boolean(row.collected),
  collectedAt: row.collected_at || null,
  createdAt: row.created_at,
});

const serializeExpense = (row) => ({
  id: row.expense_code,
  name: row.name,
  amount: Number(row.amount),
  note: row.note || '',
  createdAt: row.created_at,
});

const isMissingTableError = (error) =>
  ['42P01', 'PGRST205'].includes(error?.code) ||
  /could not find the table/i.test(error?.message || '');

const DATABASE_NOT_READY_MESSAGE =
  'Database belum diinisialisasi. Jalankan schema.sql di Supabase terlebih dahulu.';

module.exports = {
  SERVICE_RATES,
  calculateTotal,
  resolveService,
  serializeOrder,
  serializeExpense,
  isMissingTableError,
  DATABASE_NOT_READY_MESSAGE,
};
