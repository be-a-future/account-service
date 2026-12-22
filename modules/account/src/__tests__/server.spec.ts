import { ApolloServer } from '@apollo/server';
import { AddressInfo } from 'net';
import { close, config, start } from '../../test/helpers';

const listeners = () => ({ SIGTERM: process.listeners('SIGTERM'), SIGINT: process.listeners('SIGINT') });

afterEach(() => jest.restoreAllMocks());

describe('server lifecycle', () => {
  it('does not accumulate process signal listeners across server instances', async () => {
    const before = listeners();
    const first = await start({ ...config, port: 0 });
    await close(first);
    const second = await start({ ...config, port: 0 });
    await close(second);
    expect(listeners()).toEqual(before);
  });

  it('supports concurrent and repeated programmatic stops', async () => {
    const application = await start({ ...config, port: 0 });
    const first = application.stop();
    const second = application.stop();
    expect(first).toBe(second);
    await Promise.all([first, second]);
    await application.stop();
    expect(application.httpServer.listening).toBe(false);
  });

  it('rejects a busy port, stops Apollo, and preserves the other listener', async () => {
    const before = listeners();
    const occupied = await start({ ...config, port: 0 });
    const port = (occupied.httpServer.address() as AddressInfo).port;
    const stop = jest.spyOn(ApolloServer.prototype, 'stop');
    try {
      await expect(start({ ...config, port })).rejects.toMatchObject({ code: 'EADDRINUSE' });
      expect(stop).toHaveBeenCalledTimes(1);
      expect(occupied.httpServer.listening).toBe(true);
      expect(listeners()).toEqual(before);
    } finally {
      await close(occupied);
    }
  });

  it('propagates Apollo startup failures without installing signal handlers', async () => {
    const before = listeners();
    const error = new Error('Apollo startup failed');
    jest.spyOn(ApolloServer.prototype, 'start').mockRejectedValue(error);
    await expect(start({ ...config, port: 0 })).rejects.toThrow(error);
    expect(listeners()).toEqual(before);
  });

  it('validates timeout settings before starting Apollo', async () => {
    const apolloStart = jest.spyOn(ApolloServer.prototype, 'start');
    await expect(start({ ...config, ldap: { ...config.ldap, loginTimeout: 0 } })).rejects.toThrow('LDAP_LOGIN_TIMEOUT');
    expect(apolloStart).not.toHaveBeenCalled();
  });

  it('rejects invalid ports supplied directly before starting Apollo', async () => {
    const apolloStart = jest.spyOn(ApolloServer.prototype, 'start');
    await expect(start({ ...config, port: 65536 })).rejects.toThrow('PORT');
    expect(apolloStart).not.toHaveBeenCalled();
  });

  it('rejects invalid token durations supplied directly before starting Apollo', async () => {
    const apolloStart = jest.spyOn(ApolloServer.prototype, 'start');
    await expect(start({ ...config, authToken: { ...config.authToken, expiresIn: '500ms' } })).rejects.toThrow('AUTH_TOKEN_EXPIRES_IN');
    expect(apolloStart).not.toHaveBeenCalled();
  });

  it('rejects insecure cross-site cookies supplied directly before starting Apollo', async () => {
    const apolloStart = jest.spyOn(ApolloServer.prototype, 'start');
    await expect(
      start({ ...config, refreshToken: { secret: 'secret', expiresIn: '1d', cookieName: 'refreshToken', cookieSameSite: 'none', cookieSecure: false } }),
    ).rejects.toThrow('SameSite=None require Secure=true');
    expect(apolloStart).not.toHaveBeenCalled();
  });
});
