const express = require('express');
const router = express.Router();
const supabase = require('../config/supabase');
const { createAuthClient } = require('../config/authClient');
const requireAuth = require('../middleware/auth');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function readCredentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  return { email, password };
}

function validateCredentials(email, password) {
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return 'Format email tidak valid.';
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 72) {
    return `Password harus ${MIN_PASSWORD_LENGTH}-72 karakter.`;
  }
  return null;
}

// Bentuk respons user yang aman dikirim ke client (tanpa metadata internal).
function toPublicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.user_metadata?.name || null,
    createdAt: user.created_at,
    lastSignInAt: user.last_sign_in_at || null,
  };
}

// Bentuk respons token, dipakai login & register.
function toTokenPayload(session) {
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    token_type: 'Bearer',
    expires_in: session.expires_in,
    expires_at: session.expires_at,
  };
}

// POST /api/auth/register -> daftar akun baru (email + password)
router.post('/register', async (req, res) => {
  try {
    const { email, password } = readCredentials(req.body);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

    const invalid = validateCredentials(email, password);
    if (invalid) return res.status(400).json({ message: invalid });
    if (name.length > 80) {
      return res.status(400).json({ message: 'Nama maksimal 80 karakter.' });
    }

    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.signUp({
      email,
      password,
      options: name ? { data: { name } } : undefined,
    });

    if (error) {
      // Supabase mengembalikan pesan "User already registered" untuk email yang dipakai.
      const status = /already registered|already been registered/i.test(error.message) ? 409 : 400;
      return res.status(status).json({ message: error.message });
    }

    // Kalau konfirmasi email aktif di project Supabase, session bernilai null.
    if (!data.session) {
      return res.status(201).json({
        message: 'Akun dibuat. Cek email untuk konfirmasi sebelum login.',
        data: { user: data.user ? toPublicUser(data.user) : null },
      });
    }

    return res.status(201).json({
      message: 'Registrasi berhasil.',
      data: {
        user: toPublicUser(data.user),
        ...toTokenPayload(data.session),
      },
    });
  } catch (err) {
    console.error('Error register:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

// POST /api/auth/login -> tukar email + password menjadi token
router.post('/login', async (req, res) => {
  try {
    const { email, password } = readCredentials(req.body);

    const invalid = validateCredentials(email, password);
    if (invalid) return res.status(400).json({ message: invalid });

    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({ email, password });

    if (error) {
      const status = /email not confirmed/i.test(error.message) ? 403 : 401;
      return res.status(status).json({ message: error.message });
    }

    return res.json({
      message: 'Login berhasil.',
      data: {
        user: toPublicUser(data.user),
        ...toTokenPayload(data.session),
      },
    });
  } catch (err) {
    console.error('Error login:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

// POST /api/auth/refresh -> perbarui access token dengan refresh_token
router.post('/refresh', async (req, res) => {
  try {
    const refreshToken =
      typeof req.body?.refresh_token === 'string' ? req.body.refresh_token.trim() : '';

    if (!refreshToken) {
      return res.status(400).json({ message: 'refresh_token wajib diisi.' });
    }

    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.refreshSession({ refresh_token: refreshToken });

    if (error || !data.session) {
      return res.status(401).json({ message: 'Refresh token tidak valid atau sudah kedaluwarsa.' });
    }

    return res.json({
      message: 'Token diperbarui.',
      data: {
        user: data.user ? toPublicUser(data.user) : null,
        ...toTokenPayload(data.session),
      },
    });
  } catch (err) {
    console.error('Error refresh token:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.' });
  }
});

// GET /api/auth/me -> cek token sekaligus ambil data user yang sedang login
router.get('/me', requireAuth, (req, res) => {
  return res.json({ data: toPublicUser(req.user) });
});

// POST /api/auth/logout -> cabut token yang sedang dipakai
router.post('/logout', requireAuth, async (req, res) => {
  try {
    const { error } = await supabase.auth.admin.signOut(req.accessToken, 'local');
    if (error) {
      console.error('Error logout:', error.message);
    }
  } catch (err) {
    console.error('Error logout:', err);
  }
  // Tetap 200: token di client harus dihapus walaupun pencabutan gagal.
  return res.json({ message: 'Logout berhasil. Hapus token di sisi client.' });
});

module.exports = router;
