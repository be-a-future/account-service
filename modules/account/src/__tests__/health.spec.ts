import { createServer, Socket } from 'net';
import fetch from 'node-fetch';
import { close, config, ldapConfig, ldapServerMock, start } from '../../test/helpers';

import { close as closeSocketServer, listen, unavailableLdapUrl } from '../../test/ldapSockets';
import * as methods from '../ldap/methods';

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

describe('liveness and LDAP readiness', () => {
  it('keeps liveness successful while LDAP readiness is unavailable', async () => {
    const serverUrl = await unavailableLdapUrl();
    const application = await start({ ...config, ldap: { ...config.ldap, serverUrl, searchConnectionTimeout: 100 } });
    const connect = jest.spyOn(methods, 'getClient');
    try {
      const health = await fetch('http://127.0.0.1:3000/health');
      expect(health.status).toBe(200);
      expect(connect).not.toHaveBeenCalled();
      const readiness = await fetch('http://127.0.0.1:3000/ready');
      expect(readiness.status).toBe(503);
      expect(await readiness.json()).toEqual({ status: 'unavailable' });
      expect(readiness.headers.get('cache-control')).toBe('no-store');
      const graphql = await fetch('http://127.0.0.1:3000/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: '{ health }' }),
      });
      expect(await graphql.json()).toEqual({ data: { health: true } });
      expect(connect).toHaveBeenCalledTimes(1);
    } finally {
      connect.mockRestore();
      await close(application);
    }
  });

  it('reports readiness when LDAP accepts the service bind and closes its connection', async () => {
    const ldap = await ldapServerMock(1234, ldapConfig, []);
    const application = await start(config);
    try {
      const readiness = await fetch('http://127.0.0.1:3000/ready');
      expect(readiness.status).toBe(200);
      expect(await readiness.json()).toEqual({ status: 'ok' });
    } finally {
      await close(application);
      await ldap.close();
    }
  });

  it('aborts a pending readiness bind during programmatic shutdown', async () => {
    const ldap = createServer();
    const serverUrl = await listen(ldap);
    const accepted = new Promise<Socket>((resolve) => ldap.once('connection', resolve));
    const application = await start({ ...config, ldap: { ...config.ldap, serverUrl, searchTimeout: 60000 } });
    const probe = fetch('http://127.0.0.1:3000/ready');
    const socket = await accepted;
    socket.on('error', () => undefined);
    // Acceptance precedes the LDAP client's connect callback. Wait for the bind
    // bytes so this test cancels an active bind rather than a pending connect.
    const binding = new Promise<void>((resolve, reject) => {
      const deadline = setTimeout(() => reject(new Error('Readiness did not send its bind request')), 3000);
      const closedEarly = () => {
        clearTimeout(deadline);
        reject(new Error('Readiness socket closed before binding'));
      };
      socket.once('close', closedEarly);
      socket.once('data', () => {
        clearTimeout(deadline);
        socket.removeListener('close', closedEarly);
        resolve();
      });
    });
    socket.resume();
    try {
      await binding;
      const closed = new Promise<void>((resolve, reject) => {
        const deadline = setTimeout(() => reject(new Error('Readiness socket stayed open after shutdown')), 3000);
        socket.once('close', () => {
          clearTimeout(deadline);
          resolve();
        });
      });
      const [response] = await Promise.all([probe, application.stop(), closed]);
      expect(response.status).toBe(503);
      expect(socket.destroyed).toBe(true);
    } finally {
      socket.destroy();
      await close(application);
      await closeSocketServer(ldap);
    }
  });
});
