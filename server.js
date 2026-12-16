require('dotenv').config();
const express = require('express');
const cors = require('cors');

const tambahRoutes = require('./routes/tambah');
const hapusRoutes = require('./routes/hapus');
const authRoutes = require('./routes/auth');
const requireAuth = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'OK', message: 'Backend Laundry Bersih Studio berjalan' });
});

// Auth terbuka: register, login, refresh.
app.use('/api/auth', authRoutes);

// Route bisnis dilindungi token: kirim header `Authorization: Bearer <access_token>`.
// Untuk menonaktifkan sementara saat testing tanpa token, ganti `requireAuth` jadi `(req, res, next) => next()`.
app.use('/api', requireAuth, tambahRoutes);
app.use('/api', requireAuth, hapusRoutes);

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});