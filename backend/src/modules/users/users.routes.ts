import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { requireAuth, requirePermission, requireRoles, type AuthRequest } from '../../middleware/auth';

export const usersRouter = Router();
usersRouter.use(requireAuth, requireRoles(Role.ADMIN), requirePermission('staff.manage'));
const fail = (res: any, status: number, message: string) => res.status(status).json({ success: false, message, errors: [], data: null, meta: null });
const staffSchema = z.object({ name: z.string().trim().min(2).max(150), email: z.string().email(), password: z.string().min(8), role: z.enum(['ADMIN', 'PETUGAS']) });
const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).max(200).optional(),
  role: z.enum(['ADMIN', 'PETUGAS']).optional(),
});

usersRouter.get('/', async (_req, res, next) => { try { const data = await prisma.user.findMany({ where: { role: { in: [Role.ADMIN, Role.PETUGAS] } }, select: { id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true }, orderBy: { name: 'asc' } }); res.json({ success: true, message: 'Data pengguna staf berhasil dimuat.', data, meta: null }); } catch (e) { next(e); } });
usersRouter.post('/staff', async (req: AuthRequest, res, next) => { try { const input = staffSchema.safeParse(req.body); if (!input.success) { fail(res, 400, 'Data pengguna staf tidak valid.'); return; } const data = await prisma.user.create({ data: { name: input.data.name, email: input.data.email.toLowerCase(), passwordHash: await bcrypt.hash(input.data.password, 12), role: input.data.role } }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'STAFF_CREATED', entityType: 'USER', entityId: data.id, description: `Akun staf ${data.email} dibuat.` } }); res.status(201).json({ success: true, message: 'Akun staf berhasil dibuat.', data: { id: data.id, name: data.name, email: data.email, role: data.role, isActive: data.isActive }, meta: null }); } catch (e: any) { if (e.code === 'P2002') { fail(res, 409, 'Email sudah digunakan.'); return; } next(e); } });
usersRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const input = updateStaffSchema.safeParse(req.body);
    if (!Number.isInteger(id) || !input.success) { fail(res, 400, 'Data pengguna staf tidak valid.'); return; }
    const current = await prisma.user.findUnique({ where: { id } });
    if (!current || (current.role !== Role.ADMIN && current.role !== Role.PETUGAS)) { fail(res, 404, 'Pengguna staf tidak ditemukan.'); return; }
    if (id === req.user!.id && input.data.role && input.data.role !== Role.ADMIN) { fail(res, 422, 'Role akun sendiri tidak dapat diturunkan dari sesi ini.'); return; }
    if (id === req.user!.id && input.data.email) { fail(res, 422, 'Email akun sendiri tidak dapat diubah dari sesi ini.'); return; }
    const { password, ...rest } = input.data;
    const data = await prisma.user.update({
      where: { id },
      data: { ...rest, ...(rest.email ? { email: rest.email.toLowerCase() } : {}), ...(password ? { passwordHash: await bcrypt.hash(password, 12) } : {}) },
    });
    await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'STAFF_UPDATED', entityType: 'USER', entityId: id, description: `Akun staf ${data.email} diperbarui.` } });
    res.json({ success: true, message: 'Akun staf berhasil diperbarui.', data: { id: data.id, name: data.name, email: data.email, role: data.role, isActive: data.isActive }, meta: null });
  } catch (e: any) { if (e.code === 'P2025') { fail(res, 404, 'Pengguna staf tidak ditemukan.'); return; } if (e.code === 'P2002') { fail(res, 409, 'Email sudah digunakan.'); return; } next(e); }
});

usersRouter.patch('/:id/status', async (req: AuthRequest, res, next) => { try { const id = Number(req.params.id); if (id === req.user!.id) { fail(res, 422, 'Akun sendiri tidak dapat dinonaktifkan dari sesi ini.'); return; } const isActive = z.boolean().safeParse(req.body.isActive); if (!isActive.success) { fail(res, 400, 'Status aktif tidak valid.'); return; } const data = await prisma.user.update({ where: { id }, data: { isActive: isActive.data } }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'STAFF_STATUS_CHANGED', entityType: 'USER', entityId: id, description: `Status akun ${data.email} diubah.` } }); res.json({ success: true, message: 'Status akun berhasil diperbarui.', data: { id: data.id, name: data.name, email: data.email, role: data.role, isActive: data.isActive }, meta: null }); } catch (e: any) { if (e.code === 'P2025') { fail(res, 404, 'Pengguna tidak ditemukan.'); return; } next(e); } });

// Akun tidak dihapus secara permanen, hanya dinonaktifkan.
usersRouter.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { fail(res, 400, 'ID pengguna tidak valid.'); return; }
    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id }, select: { id: true, email: true, role: true, isActive: true } });
      if (!target) throw new Error('USER_NOT_FOUND');
      if (id === req.user!.id) throw new Error('USER_SELF');
      if (target.role === Role.ADMIN && target.isActive) {
        const activeAdmins = await tx.user.count({ where: { role: Role.ADMIN, isActive: true } });
        if (activeAdmins <= 1) throw new Error('LAST_ACTIVE_ADMIN');
      }
      await tx.user.update({ where: { id }, data: { isActive: false } });
      await tx.auditLog.create({ data: { userId: req.user!.id, action: 'STAFF_DEACTIVATED', entityType: 'USER', entityId: id, description: `Akun ${target.email} dinonaktifkan.` } });
    });
    res.json({ success: true, message: 'Akun berhasil dinonaktifkan.', data: null, meta: null });
  } catch (e: any) {
    const messages: Record<string, [number, string]> = {
      USER_NOT_FOUND: [404, 'Pengguna tidak ditemukan.'],
      USER_SELF: [409, 'Akun sendiri tidak dapat dinonaktifkan dari sesi ini.'],
      LAST_ACTIVE_ADMIN: [409, 'Admin aktif terakhir tidak dapat dinonaktifkan.'],
    };
    if (messages[e.message]) { const [status, message] = messages[e.message]; fail(res, status, message); return; }
    next(e);
  }
});
