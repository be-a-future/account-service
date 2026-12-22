import { applyTraceIdAndCorrelationId, loggerMocked } from '@bafx/logger';
import { isLeft } from '@bafx/utils';
import { Socket, createServer } from 'net';
import { config } from '../../../test/helpers';
import { close, listen, unavailableLdapUrl } from '../../../test/ldapSockets';
import sdk from '../sdk';

const logger = applyTraceIdAndCorrelationId('trace-id', 'correlation-id', loggerMocked);

describe('LDAP socket failures', () => {
  it('returns a connection error when the login server is unavailable', async () => {
    const serverUrl = await unavailableLdapUrl();
    const result = await sdk({ ...config, ldap: { ...config.ldap, serverUrl, loginConnectionTimeout: 200 } }).login(logger, 'password', { filter: '(objectClass=*)' });
    expect(isLeft(result)).toBe(true);
    expect(result.value).toMatchObject({ code: 'ECONNREFUSED' });
  });

  it('returns an error when every configured search server is unavailable', async () => {
    const first = await unavailableLdapUrl();
    const second = await unavailableLdapUrl();
    const result = await sdk({ ...config, ldap: { ...config.ldap, serverUrl: [first, second], searchConnectionTimeout: 200 } }).search(logger, { filter: '(objectClass=*)' });
    expect(isLeft(result)).toBe(true);
    expect(result.value).toEqual(new Error('No ldap client was available'));
  });

  it('closes the socket when a connected LDAP server never answers a bind request', async () => {
    const server = createServer();
    const serverUrl = await listen(server);
    const accepted = new Promise<Socket>((resolve) => server.once('connection', resolve));
    const pending = sdk({ ...config, ldap: { ...config.ldap, serverUrl, searchTimeout: 50, searchConnectionTimeout: 200 } }).search(logger, { filter: '(objectClass=*)' });
    const socket = await accepted;
    socket.resume();
    try {
      const closed = new Promise<void>((resolve, reject) => {
        const deadline = setTimeout(() => reject(new Error('LDAP client left the timed-out socket open')), 1000);
        socket.once('close', () => {
          clearTimeout(deadline);
          resolve();
        });
      });
      const [result] = await Promise.all([pending, closed]);
      expect(isLeft(result)).toBe(true);
      expect(result.value).toBeInstanceOf(Error);
      expect(socket.destroyed).toBe(true);
    } finally {
      socket.destroy();
      await close(server);
    }
  });
});
