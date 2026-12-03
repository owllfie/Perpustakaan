import './config/env';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { booksRouter } from './modules/books/books.routes';
import { authRouter } from './modules/auth/auth.routes';
import { loansRouter } from './modules/loans/loans.routes';
import { reservationsRouter } from './modules/reservations/reservations.routes';
import { finesRouter } from './modules/fines/fines.routes';
import { membersRouter } from './modules/members/members.routes';
import { catalogRouter } from './modules/catalog/catalog.routes';
import { systemRouter } from './modules/system/system.routes';
import { reportsRouter } from './modules/reports/reports.routes';
import { usersRouter } from './modules/users/users.routes';
import { accessRouter } from './modules/access/access.routes';
import { errorHandler, notFound } from './middleware/errors';
export const app = express();
app.set('trust proxy', 1);

const frontendOrigins = (process.env.FRONTEND_URL ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || frontendOrigins.includes(origin)) callback(null, true);
    else callback(new Error('Origin tidak diizinkan.'));
  },
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());
app.get('/api/v1/health', (_req, res) => res.json({ success: true, message: 'Layanan aktif.', data: { status: 'ok' }, meta: null }));
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/loans', loansRouter);
app.use('/api/v1/reservations', reservationsRouter);
app.use('/api/v1/fines', finesRouter);
app.use('/api/v1/members', membersRouter);
app.use('/api/v1', catalogRouter);
app.use('/api/v1', systemRouter);
app.use('/api/v1', reportsRouter);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/access', accessRouter);
app.use('/api/v1/books', booksRouter);
app.use(notFound);
app.use(errorHandler);
export default app;
