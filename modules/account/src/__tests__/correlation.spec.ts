import * as logging from '@bafx/logger';
import fetch from 'node-fetch';
import { close, config, start } from '../../test/helpers';
import { unavailableLdapUrl } from '../../test/ldapSockets';

afterEach(() => jest.restoreAllMocks());

describe('HTTP correlation IDs', () => {
  it('propagates identifiers from GraphQL login into LDAP connection logs', async () => {
    const output = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(logging, 'getLogger').mockReturnValue(logging.loggerMocked);
    const serverUrl = await unavailableLdapUrl();
    const app = await start({ ...config, ldap: { ...config.ldap, serverUrl, loginConnectionTimeout: 200 } });
    try {
      const response = await fetch('http://127.0.0.1:3000/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Trace-Id': 'login-trace', 'X-Correlation-Id': 'login-correlation' },
        body: JSON.stringify({
          query: 'query { login(login: { username: "ldap-user", password: "password", options: { filter: "(userPrincipalName={0})" } }) { ... on AccountError { key } } }',
        }),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ data: { login: { key: 'data' } } });
      expect(output).toHaveBeenCalledWith(expect.objectContaining({ traceId: 'login-trace', correlationId: 'login-correlation', operationName: 'request' }));
      expect(output).toHaveBeenCalledWith(expect.objectContaining({ traceId: 'login-trace', correlationId: 'login-correlation', operationName: 'connect', level: 'error' }));
      expect(output).toHaveBeenCalledWith(expect.objectContaining({ traceId: 'login-trace', correlationId: 'login-correlation', operationName: 'login' }));
    } finally {
      await close(app);
    }
  });

  it('uses the same identifiers throughout a refresh-token request', async () => {
    const output = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(logging, 'getLogger').mockReturnValue(logging.loggerMocked);
    const app = await start(config);
    try {
      const response = await fetch('http://127.0.0.1:3000/refresh_token', {
        headers: { 'X-Trace-Id': 'refresh-trace', 'X-Correlation-Id': 'refresh-correlation', Cookie: 'refreshToken=invalid' },
      });
      expect(response.status).toBe(400);
      expect(output).toHaveBeenCalledWith(expect.objectContaining({ traceId: 'refresh-trace', correlationId: 'refresh-correlation', operationName: '/refresh_token' }));
      expect(output).toHaveBeenCalledWith(
        expect.objectContaining({ traceId: 'refresh-trace', correlationId: 'refresh-correlation', operationName: 'generateTokens', level: 'error' }),
      );
    } finally {
      await close(app);
    }
  });
});
