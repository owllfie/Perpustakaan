import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';

const secret = () => {
  const value = process.env.SESSION_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET belum dikonfigurasi.');
  return 'development-only-secret-change-me';
};
export type AuthUser = { id: number; role: Role; email: string };
export type AuthRequest = Request & { user?: AuthUser };

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.session;
  if (!token) { res.status(401).json({ success: false, message: 'Silakan masuk terlebih dahulu.', errors: [], data: null, meta: null }); return; }
  try {
    const payload = jwt.verify(token, secret());
    if (typeof payload !== 'object' || payload === null || typeof payload.id !== 'number' || typeof payload.role !== 'string' || typeof payload.email !== 'string') throw new Error('Invalid session claims');
    const user = await prisma.user.findUnique({ where: { id: payload.id }, select: { id: true, role: true, email: true, isActive: true } });
    if (!user?.isActive || user.role !== payload.role || user.email !== payload.email) throw new Error('Invalid session user');
    req.user = { id: user.id, role: user.role, email: user.email };
    next();
  }
  catch { res.status(401).json({ success: false, message: 'Sesi tidak valid atau sudah kedaluwarsa.', errors: [], data: null, meta: null }); }
}

export function requireRoles(...roles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) { res.status(403).json({ success: false, message: 'Anda tidak memiliki izin untuk aksi ini.', errors: [], data: null, meta: null }); return; }
    next();
  };
}

export function requirePermission(permission: string) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) { res.status(401).json({ success: false, message: 'Silakan masuk terlebih dahulu.', errors: [], data: null, meta: null }); return; }
    try {
      const record = await prisma.rolePermission.findUnique({
        where: { role_permission: { role: req.user.role, permission } },
        select: { allowed: true },
      });
      if (!record?.allowed) { res.status(403).json({ success: false, message: 'Akses untuk fitur ini tidak diizinkan bagi peran Anda.', errors: [], data: null, meta: null }); return; }
      next();
    } catch (error) { next(error); }
  };
}

export async function permissionsFor(role: Role): Promise<string[]> {
  const records = await prisma.rolePermission.findMany({ where: { role, allowed: true }, select: { permission: true } });
  return records.map((record) => record.permission);
}

export const sessionToken = (user: AuthUser) => jwt.sign(user, secret(), { expiresIn: '8h' });

export function sessionCookieOptions() {
  const secure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
  const sameSite = process.env.COOKIE_SAMESITE === 'lax' || process.env.COOKIE_SAMESITE === 'strict'
    ? process.env.COOKIE_SAMESITE
    : secure ? 'none' : 'lax';
  return {
    httpOnly: true,
    secure,
    sameSite: sameSite as 'none' | 'lax' | 'strict',
    path: '/',
    maxAge: 8 * 60 * 60 * 1000,
  };
}

