import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { apiClient, startTestServer } from './helpers/api.js';

describe('health endpoint', () => {
  let server;
  let client;

  beforeAll(async () => {
    server = await startTestServer();
    client = apiClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.close();
  });

  it('returns ok on GET /api/health', async () => {
    const response = await client.get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('returns a NOT_FOUND error envelope for unknown API routes', async () => {
    const response = await client.get('/api/missing');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String),
      },
    });
  });
});
