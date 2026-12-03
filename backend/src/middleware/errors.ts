import type { ErrorRequestHandler } from 'express';

export const notFound = (_req: any, res: any) => {
  res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan.', errors: [], data: null, meta: null });
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  // Keep production diagnostics useful without logging request bodies,
  // cookies, authorization headers, passwords, or connection strings.
  const name = error instanceof Error ? error.name : 'UnknownError';
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[api-error] ${name}: ${message}`);
  res.status(500).json({ success: false, message: 'Terjadi kesalahan pada server.', errors: [], data: null, meta: null });
};
