// Sign-in for the summaries view.
//   GET    /api/session   -> { signedIn, email, admin, auth: { url, key } }
//   POST   /api/session   {access_token} (Supabase access token after Google sign-in, as in Doer GO) -> sets the session cookie
//   DELETE /api/session   -> signs out
const { verifySupabase, authConfig, makeToken, setCookie, viewer, admins } = require('../lib/session');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const auth = authConfig();

  if (req.method === 'GET') {
    const v = viewer(req);
    return res.status(200).json(v ? { signedIn: true, email: v.email, admin: v.admin, auth } : { signedIn: false, auth });
  }
  if (req.method === 'DELETE') {
    setCookie(res, '', 0);
    return res.status(200).json({ ok: true });
  }
  if (req.method === 'POST') {
    if (!process.env.SESSION_SECRET) return res.status(500).json({ ok: false, error: 'SESSION_SECRET is not set' });
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
    try {
      const email = await verifySupabase(String(b?.access_token || ''));
      setCookie(res, makeToken({ email }, process.env.SESSION_SECRET));
      return res.status(200).json({ ok: true, email, admin: admins().includes(email) });
    } catch (e) {
      return res.status(e.status || 500).json({ ok: false, error: e.message });
    }
  }
  res.setHeader('Allow', 'GET, POST, DELETE');
  return res.status(405).json({ ok: false, error: 'Method not allowed' });
};
