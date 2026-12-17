const { createAuthClient } = require('../config/authClient');

const BEARER_PATTERN = /^Bearer\s+(.+)$/i;

/**
 * Middleware proteksi route.
 * Pemakaian di client: header `Authorization: Bearer <access_token>`
 * Hasil verifikasi disimpan di req.user (objek user Supabase) dan req.accessToken.
 */
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(BEARER_PATTERN);

  if (!match) {
    return res.status(401).json({
      message: 'Token tidak ditemukan. Sertakan header Authorization: Bearer <token>.',
    });
  }

  const token = match[1].trim();

  try {
    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({ message: 'Token tidak valid atau sudah kedaluwarsa.' });
    }

    req.user = data.user;
    req.accessToken = token;
    return next();
  } catch (err) {
    console.error('Error verifikasi token:', err);
    return res.status(401).json({ message: 'Gagal memverifikasi token.' });
  }
}

module.exports = requireAuth;
module.exports.requireAuth = requireAuth;
