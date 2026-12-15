import bcrypt from 'bcryptjs';
import { getDb, dbErrorResponse } from './_db.js';
import { setSessionCookie, signSession } from './_auth.js';

// A real bcrypt hash of a random value, so a login for an unknown username
// costs the same as one for a known username (no timing difference).
const DUMMY_HASH = bcrypt.hashSync(`dummy-${Math.random()}`, 10);

/* Optional fallback admin from environment variables, for when the `admins`
   collection has not been seeded yet. ADMIN_PASSWORD_HASH must be a bcrypt
   hash (generate it with `npm run hash-password`), never a plain password. */
function envAdmin(username) {
  const envUser = process.env.ADMIN_USERNAME;
  const envHash = process.env.ADMIN_PASSWORD_HASH;
  if (envUser && envHash && envUser === username) {
    return { username: envUser, passwordHash: envHash };
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!process.env.JWT_SECRET) {
    console.error('login: JWT_SECRET is not set');
    res.status(500).json({ error: 'Server misconfigured: session secret not set' });
    return;
  }

  const body = req.body || {};
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required' });
    return;
  }

  let admin;
  try {
    const db = await getDb();
    admin = await db.collection('admins').findOne({ username });
  } catch (err) {
    // If the database is down but an env admin is configured, still allow
    // that admin in, so the dashboard can at least report the DB problem.
    admin = envAdmin(username);
    if (!admin) {
      dbErrorResponse(res, err, 'login');
      return;
    }
  }
  if (!admin) admin = envAdmin(username);

  try {
    const ok = await bcrypt.compare(password, admin?.passwordHash || DUMMY_HASH);
    if (!admin || !ok) {
      res.status(401).json({ error: 'Invalid username or password' });
      return;
    }
    setSessionCookie(res, signSession(admin.username));
    res.status(200).json({ ok: true, username: admin.username });
  } catch (err) {
    console.error('login error', err?.name, err?.message);
    res.status(500).json({ error: 'Internal error' });
  }
}
