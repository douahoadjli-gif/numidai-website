/* Prints a bcrypt hash for ADMIN_PASSWORD_HASH (Vercel env var).
   Usage: ADMIN_PASSWORD='your-password' npm run hash-password
   The password is read from the environment so it doesn't land in shell
   history as an argument. Paste only the printed hash into Vercel. */
import bcrypt from 'bcryptjs';

const password = process.env.ADMIN_PASSWORD;
if (!password) {
  console.error('Set ADMIN_PASSWORD in the environment, e.g. ADMIN_PASSWORD=... npm run hash-password');
  process.exit(1);
}
console.log(bcrypt.hashSync(password, 10));
