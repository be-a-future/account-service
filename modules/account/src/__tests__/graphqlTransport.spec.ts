import fetch from 'node-fetch';
import { close, config, start } from '../../test/helpers';

const healthUrl = `http://0.0.0.0:3000/?query=${encodeURIComponent('{ health }')}`;

describe('GraphQL HTTP transport', () => {
  it('allows credentialed CORS preflight from a configured origin', async () => {
    const app = await start(config);
    try {
      const response = await fetch('http://0.0.0.0:3000/', {
        method: 'OPTIONS',
        headers: {
          Origin: 'http://localhost',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type,authorization,x-trace-id,x-correlation-id',
        },
      });
      expect(response.status).toEqual(204);
      expect(response.headers.get('access-control-allow-origin')).toEqual('http://localhost');
      expect(response.headers.get('access-control-allow-credentials')).toEqual('true');
      expect(response.headers.get('access-control-allow-headers')).toEqual('content-type,authorization,x-trace-id,x-correlation-id');
    } finally {
      await close(app);
    }
  });

  it('rejects GraphQL GET requests without a CSRF prevention header', async () => {
    const app = await start(config);
    try {
      const response = await fetch(healthUrl);
      expect(response.status).toEqual(400);
      const result = await response.json();
      expect(result.errors[0].message).toContain('Cross-Site Request Forgery');
    } finally {
      await close(app);
    }
  });

  it('accepts GraphQL GET requests with Apollo-Require-Preflight', async () => {
    const app = await start(config);
    try {
      const response = await fetch(healthUrl, { headers: { 'Apollo-Require-Preflight': 'true' } });
      expect(response.status).toEqual(200);
      expect(await response.json()).toEqual({ data: { health: true } });
    } finally {
      await close(app);
    }
  });
});
