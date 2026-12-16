// routes/orders.edit.js  — bagian EDIT (Panda)
// Endpoint: PATCH /api/orders/:id
//
// Pasang di app.js:
//   const editRouter = require("./routes/orders.edit");
//   app.use("/api/orders", requireAuth, editRouter);   // requireAuth dari Athallah
//
// Butuh dari teman satu tim:
//   - middleware/auth.js            (Athallah)  -> requireAuth
//   - repositories/orderRepository  (Debora/shared) -> findById(id), update(id, data)
//     Sesuaikan nama fungsi dengan DB yang dipakai (Mongo/Postgres/dll).

const express = require("express");
const orderRepo = require("../repositories/orderRepository");

const router = express.Router();

// Sama persis dengan SERVICE_RATES di frontend (app.js)
const SERVICE_RATES = {
  "damp-wash": { label: "Cuci lembab", rate: 10000, packageWeight: 7 },
  "dry-wash": { label: "Cuci kering", rate: 20000, packageWeight: 7 },
  "dry-fold": { label: "Cuci kering + lipat", rate: 24000, packageWeight: 7 },
  ironing: { label: "Setrika", rate: 4500 },
  complete: { label: "Komplit", rate: 5500 },
};
const METHODS = ["Jemput", "Antar"];

const calcTotal = (service, weight) =>
  Math.round(
    service.packageWeight
      ? (weight * service.rate) / service.packageWeight
      : weight * service.rate,
  );

// Validasi field yang dikirim (partial update). Mengembalikan { errors, clean }.
function validate(body) {
  const errors = [];
  const clean = {};

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name || name.length > 80) errors.push("name wajib diisi, maks 80 karakter");
    else clean.name = name;
  }
  if (body.method !== undefined) {
    if (!METHODS.includes(body.method)) errors.push("method harus 'Jemput' atau 'Antar'");
    else clean.method = body.method;
  }
  if (body.address !== undefined) {
    const address = String(body.address).trim();
    if (address.length > 240) errors.push("address maks 240 karakter");
    else clean.address = address;
  }
  if (body.weight !== undefined) {
    const weight = Number(body.weight);
    if (!Number.isFinite(weight) || weight < 0.1 || weight > 500)
      errors.push("weight harus angka 0.1 - 500 (kg)");
    else clean.weight = weight;
  }
  if (body.serviceKey !== undefined) {
    if (!SERVICE_RATES[body.serviceKey]) errors.push("serviceKey tidak dikenal");
    else clean.serviceKey = body.serviceKey;
  }
  if (body.collected !== undefined) {
    if (typeof body.collected !== "boolean") errors.push("collected harus boolean");
    else clean.collected = body.collected;
  }
  return { errors, clean };
}

router.patch("/:id", async (req, res, next) => {
  try {
    const { errors, clean } = validate(req.body ?? {});
    if (errors.length) return res.status(400).json({ message: "Validasi gagal", errors });
    if (Object.keys(clean).length === 0)
      return res.status(400).json({ message: "Tidak ada field yang diubah" });

    const existing = await orderRepo.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: "Pesanan tidak ditemukan" });

    // Gabungkan data lama + perubahan, lalu cek aturan antar-field
    const merged = {
      name: existing.name,
      method: existing.method,
      address: existing.address ?? "",
      weight: existing.weight,
      serviceKey: existing.serviceKey,
      collected: Boolean(existing.collected),
      ...clean,
    };

    if (merged.method === "Antar" && !merged.address)
      return res
        .status(400)
        .json({ message: "Validasi gagal", errors: ["address wajib diisi untuk metode Antar"] });
    if (merged.method === "Jemput") merged.address = ""; // jemput tidak butuh alamat

    const service = SERVICE_RATES[merged.serviceKey];
    const update = {
      name: merged.name,
      method: merged.method,
      address: merged.address,
      weight: merged.weight,
      serviceKey: merged.serviceKey,
      service, // snapshot label & tarif, sama seperti frontend
      total: calcTotal(service, merged.weight), // total SELALU dihitung ulang di server
      collected: merged.collected,
      collectedAt:
        merged.collected === existing.collected
          ? existing.collectedAt ?? null
          : merged.collected
            ? new Date().toISOString()
            : null,
      updatedAt: new Date().toISOString(),
    };

    const saved = await orderRepo.update(req.params.id, update);
    return res.json(saved);
  } catch (err) {
    next(err);
  }
});

module.exports = router;