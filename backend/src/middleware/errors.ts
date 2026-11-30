import type { ErrorRequestHandler } from 'express';

export const notFound = (_req: any, res: any) => {
  res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan.', errors: [], data: null, meta: null });
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server.', errors: [], data: null, meta: null });
};
