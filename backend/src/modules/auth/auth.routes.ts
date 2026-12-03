import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { permissionsFor, requireAuth, sessionCookieOptions, sessionToken, type AuthRequest } from '../../middleware/auth';
import { loginRateLimit } from '../../middleware/rate-limit';

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(8) });
const passwordSchema = z.object({ currentPassword: z.string().min(8), newPassword: z.string().min(8) });
export const authRouter = Router();

authRouter.post('/login', loginRateLimit, async (req, res, next) => {
  try {
    const input = loginSchema.safeParse(req.body);
    if (!input.success) { res.status(400).json({ success: false, message: 'Email atau password tidak valid.', errors: input.error.issues, data: null, meta: null }); return; }
    const user = await prisma.user.findUnique({ where: { email: input.data.email.toLowerCase() } });
    const valid = user && user.isActive && await bcrypt.compare(input.data.password, user.passwordHash);
    if (!valid || !user) { res.status(401).json({ success: false, message: 'Email atau password salah.', errors: [], data: null, meta: null }); return; }
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    res.cookie('session', sessionToken({ id: user.id, role: user.role, email: user.email }), sessionCookieOptions());
    res.json({ success: true, message: 'Login berhasil.', data: { id: user.id, name: user.name, email: user.email, role: user.role, permissions: await permissionsFor(user.role) }, meta: null });
  } catch (error) { next(error); }
});

authRouter.post('/logout', (_req, res) => {
  const { maxAge: _maxAge, ...clearOptions } = sessionCookieOptions();
  res.clearCookie('session', clearOptions);
  res.json({ success: true, message: 'Logout berhasil.', data: null, meta: null });
});
authRouter.get('/me', requireAuth, async (req: AuthRequest, res, next) => {
  try { const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { id: true, name: true, email: true, role: true, isActive: true, member: { select: { id: true, memberNumber: true, status: true } } } }); if (!user?.isActive) { res.status(401).json({ success: false, message: 'Akun tidak aktif.', errors: [], data: null, meta: null }); return; } res.json({ success: true, message: 'Profil sesi berhasil dimuat.', data: { ...user, permissions: await permissionsFor(user.role) }, meta: null }); } catch (error) { next(error); }
});

authRouter.post('/change-password', requireAuth, async (req: AuthRequest, res, next) => {
  try { const input = passwordSchema.safeParse(req.body); if (!input.success) { res.status(400).json({ success: false, message: 'Password baru tidak valid.', errors: input.error.issues, data: null, meta: null }); return; } const user = await prisma.user.findUnique({ where: { id: req.user!.id } }); if (!user || !(await bcrypt.compare(input.data.currentPassword, user.passwordHash))) { res.status(401).json({ success: false, message: 'Password saat ini salah.', errors: [], data: null, meta: null }); return; } await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(input.data.newPassword, 12) } }); res.json({ success: true, message: 'Password berhasil diubah.', data: null, meta: null }); } catch (e) { next(e); }
});
