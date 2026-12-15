/* Configuration check for the admin/backend setup. Reports only booleans and
   a coarse status: never values of environment variables or error details. */
import { getDb } from './_db.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const checks = {
    mongodb_uri_set: !!process.env.MONGODB_URI,
    jwt_secret_set: !!process.env.JWT_SECRET,
    env_admin_set: !!(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD_HASH),
    database: 'not_checked',
    db_admin_exists: false
  };

  if (checks.mongodb_uri_set) {
    try {
      const db = await getDb();
      await db.command({ ping: 1 });
      checks.database = 'ok';
      checks.db_admin_exists = (await db.collection('admins').countDocuments({}, { limit: 1 })) > 0;
    } catch (err) {
      checks.database =
        err?.code === 18 || /auth/i.test(err?.message || '') ? 'auth_failed' : 'unreachable';
    }
  }

  const ok =
    checks.database === 'ok' &&
    checks.jwt_secret_set &&
    (checks.db_admin_exists || checks.env_admin_set);
  res.status(ok ? 200 : 503).json({ ok, ...checks });
}
