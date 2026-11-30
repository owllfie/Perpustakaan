import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { isPermissionKey, PERMISSIONS, PERMISSION_KEYS, PROTECTED_PERMISSIONS } from '../../lib/permissions';
import { requireAuth, requirePermission, requireRoles, type AuthRequest } from '../../middleware/auth';

export const accessRouter = Router();
accessRouter.use(requireAuth, requireRoles(Role.ADMIN), requirePermission('access.manage'));

const roles = [Role.ADMIN, Role.PETUGAS, Role.ANGGOTA];
const updateSchema = z.object({
  updates: z.array(z.object({
    role: z.nativeEnum(Role),
    permission: z.string().refine(isPermissionKey, 'Izin tidak dikenal.'),
    allowed: z.boolean(),
  })).min(1).max(100),
});

const fail = (res: any, status: number, message: string) => res.status(status).json({ success: false, message, errors: [], data: null, meta: null });

function emptyMatrix(): Record<string, Record<string, boolean>> {
  return Object.fromEntries(roles.map((role) => [role, Object.fromEntries(PERMISSION_KEYS.map((key) => [key, false]))]));
}

accessRouter.get('/', async (_req, res, next) => {
  try {
    const records = await prisma.rolePermission.findMany({ where: { role: { in: roles } } });
    const matrix = emptyMatrix();
    for (const record of records) matrix[record.role][record.permission] = record.allowed;
    res.json({
      success: true,
      message: 'Matriks hak akses berhasil dimuat.',
      data: { permissions: PERMISSIONS, roles, matrix, protected: PROTECTED_PERMISSIONS },
      meta: null,
    });
  } catch (error) { next(error); }
});

accessRouter.put('/', async (req: AuthRequest, res, next) => {
  try {
    const input = updateSchema.safeParse(req.body);
    if (!input.success) { fail(res, 400, 'Perubahan hak akses tidak valid.'); return; }

    const blocked = input.data.updates.some(({ role, permission, allowed }) => {
      if (!allowed && PROTECTED_PERMISSIONS.some((item) => item.role === role && item.key === permission)) return true;
      return permission === 'access.manage' && role !== Role.ADMIN && allowed;
    });
    if (blocked) { fail(res, 422, 'Izin ini tidak dapat diubah karena diperlukan untuk keamanan sistem.'); return; }

    const changed = await prisma.$transaction(async (tx) => {
      const result: string[] = [];
      for (const update of input.data.updates) {
        const current = await tx.rolePermission.findUnique({ where: { role_permission: { role: update.role, permission: update.permission } } });
        await tx.rolePermission.upsert({
          where: { role_permission: { role: update.role, permission: update.permission } },
          update: { allowed: update.allowed },
          create: { role: update.role, permission: update.permission, allowed: update.allowed },
        });
        if (!current || current.allowed !== update.allowed) result.push(`${update.role}:${update.permission}=${update.allowed}`);
      }
      if (result.length) {
        await tx.auditLog.create({
          data: {
            userId: req.user!.id,
            action: 'ACCESS_UPDATED',
            entityType: 'ROLE_PERMISSION',
            description: `Hak akses diperbarui: ${result.join(', ')}.`,
          },
        });
      }
      return result;
    });

    res.json({ success: true, message: changed.length ? 'Hak akses berhasil diperbarui.' : 'Tidak ada perubahan hak akses.', data: { changed }, meta: null });
  } catch (error) { next(error); }
});
