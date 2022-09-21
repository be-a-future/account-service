import fetch from 'node-fetch';
import { close, config, start } from '../testHelpers';

describe('server', () => {
  it('should check health', async () => {
    const app = await start(config);

    const response = await fetch('http://0.0.0.0:3000/health');
    await close(app);
    expect(response.status).toEqual(200);

    expect(await response.json()).toEqual({ status: 'ok' });
  });
});
