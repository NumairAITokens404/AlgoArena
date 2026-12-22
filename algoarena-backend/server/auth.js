import { randomBytes, createHash } from 'node:crypto';
import { Session, create } from './models.js';
import { config } from './config.js';
import { HttpError } from './errors.js';
export const cookieName = 'algoarena_session';
const digest = value => createHash('sha256').update(value).digest('hex');
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.production, path: '/' };
export async function issueSession(res, user) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await create(Session, { tokenHash: digest(token), userId: user.id, expiresAt });
  res.cookie(cookieName, token, { ...cookieOptions, expires: expiresAt });
  return { userId: user.id, name: user.name, email: user.email };
}
export async function requireUser(req, _res, next) {
  const token = req.cookies[cookieName];
  const session = token && await Session.findOne({ tokenHash: digest(token), expiresAt: { $gt: new Date() } });
  if (!session) throw new HttpError(401, 'Please log in to continue.');
  req.userId = session.userId;
  next();
}
export async function logout(req, res) {
  if (req.cookies[cookieName]) await Session.deleteOne({ tokenHash: digest(req.cookies[cookieName]) });
  res.clearCookie(cookieName, cookieOptions).json({ message: 'Logged out.' });
}
