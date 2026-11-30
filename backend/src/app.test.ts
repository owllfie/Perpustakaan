import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from './app';

describe('health endpoint', () => {
  it('returns the standard success envelope', async () => {
    const response = await request(app).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ success: true, data: { status: 'ok' }, meta: null });
  });

  it('returns a standard 404 envelope for unknown routes', async () => {
    const response = await request(app).get('/api/v1/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false, data: null, meta: null });
  });

  it('rejects protected endpoints without a session', async () => {
    const response = await request(app).get('/api/v1/notifications');
    expect(response.status).toBe(401);
    expect(response.body.message).toContain('masuk');
  });
});
