import fetch from 'node-fetch';
import { close, config, start } from '../../test/helpers';

describe('health', () => {
  it('should check health via graphQl', async () => {
    const app = await start(config);

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            health
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json' },
    });
    await close(app);

    expect(response.status).toEqual(200);
    const parsed = await response.json();
    expect(parsed.data).toEqual({ health: true });
  });

  it('should check health via REST api', async () => {
    const app = await start(config);

    const response = await fetch('http://0.0.0.0:3000/health');
    await close(app);
    expect(response.status).toEqual(200);

    expect(await response.json()).toEqual({ status: 'ok' });
  });
});
