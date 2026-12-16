require('dotenv').config();
const express = require('express');
const cors = require('cors');

const tambahRoutes = require('./routes/tambah');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'OK', message: 'Backend Laundry Bersih Studio berjalan' });
});

app.use('/api', tambahRoutes);

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});