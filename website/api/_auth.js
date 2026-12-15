import jwt from 'jsonwebtoken';

export const COOKIE_NAME = 'numidai_session';
export const SESSION_HOURS = 12;

export function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  const match = raw.split(';').map((s) => s.trim()).find((s) => s.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

function cookieAttributes(maxAge) {
  return ['Path=/', 'HttpOnly', 'Secure', 'SameSite=Strict', `Max-Age=${maxAge}`];
}

export function setSessionCookie(res, token) {
  res.setHeader(
    'Set-Cookie',
    [`${COOKIE_NAME}=${token}`, ...cookieAttributes(SESSION_HOURS * 60 * 60)].join('; ')
  );
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', [`${COOKIE_NAME}=`, ...cookieAttributes(0)].join('; '));
}

export function signSession(username) {
  return jwt.sign({ sub: username, role: 'admin' }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: `${SESSION_HOURS}h`
  });
}

/** Returns the decoded session payload, or null if there is no valid admin session. */
export function requireAdmin(req) {
  const jwtSecret = process.env.JWT_SECRET;
  const token = readCookie(req, COOKIE_NAME);
  if (!token || !jwtSecret) return null;
  try {
    const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    return payload?.role === 'admin' && payload.sub ? payload : null;
  } catch {
    return null;
  }
}
