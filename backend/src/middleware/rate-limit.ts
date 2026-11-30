import type { NextFunction, Request, Response } from 'express';

const attempts = new Map<string, { count: number; resetAt: number }>();
export function loginRateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip ?? 'unknown'; const now = Date.now(); const current = attempts.get(key);
  if (!current || current.resetAt <= now) { attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 }); next(); return; }
  if (current.count >= 5) { res.status(429).json({ success: false, message: 'Terlalu banyak percobaan login. Coba lagi nanti.', errors: [], data: null, meta: null }); return; }
  current.count += 1; next();
}
