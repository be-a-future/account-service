import jwtDecode from 'jwt-decode';
import { close, config, getCookiesToken, ldapConfig, ldapServerMock, ldapUser, loginQuery, refreshTokenRequest, start } from '../../test/helpers';
import { IRefreshTokenConfig } from '../interfaces';
import { IVerifiedToken } from '../modules/token/interfaces';
import SpyInstance = jest.SpyInstance;

describe('refreshToken', () => {
  let dateNowSpy: SpyInstance;
  beforeAll(() => {
    dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => new Date('2023-01-01').getTime());
  });

  afterAll(() => {
    dateNowSpy.mockRestore();
  });

  it.each<{
    name: string;
    settings: Partial<IRefreshTokenConfig>;
    attributes: string[];
  }>([
    {
      name: 'default cookie',
      settings: {},
      attributes: ['Path=/', 'HttpOnly', 'SameSite=Lax'],
    },
    {
      name: 'custom cookie over HTTPS',
      settings: {
        cookieName: 'accountRefresh',
        cookieSecure: true,
        cookieSameSite: 'strict',
      },
      attributes: ['Path=/', 'HttpOnly', 'Secure', 'SameSite=Strict'],
    },
    {
      name: 'cross-site cookie',
      settings: {
        cookieName: 'crossSiteRefresh',
        cookieSecure: true,
        cookieSameSite: 'none',
      },
      attributes: ['Path=/', 'HttpOnly', 'Secure', 'SameSite=None'],
    },
  ])('should use consistent settings for login and refresh with $name', async ({ settings, attributes }) => {
    const refreshConfig: IRefreshTokenConfig = {
      cookieSecure: false,
      cookieSameSite: 'lax',
      cookieName: 'refreshToken',
      secret: 'refresh-secret',
      expiresIn: '2d',
      ...settings,
    };
    const app = await start({ ...config, refreshToken: refreshConfig });
    try {
      const loginResponse = await loginQuery(config.admin?.username || '', 'admin');
      const loginCookie = loginResponse.headers.get('set-cookie') || '';
      expect(loginCookie).toMatch(new RegExp(`^${refreshConfig.cookieName}=`));
      attributes.forEach((attribute) => expect(loginCookie.split('; ')).toContain(attribute));
      expect(loginCookie).toContain('Expires=Tue, 03 Jan 2023 00:00:00 GMT');
      if (!settings.cookieSecure) {
        expect(loginCookie.split('; ')).not.toContain('Secure');
      }

      const [, token] = getCookiesToken(loginCookie);
      const response = await refreshTokenRequest(token, undefined, refreshConfig.cookieName);
      expect(response.status).toBe(200);
      const refreshedCookie = response.headers.get('set-cookie') || '';
      expect(refreshedCookie).toBe(loginCookie);
      expect((await response.json()).accessToken).toBeTruthy();

      if (settings.cookieName) {
        const wrongNameResponse = await refreshTokenRequest(token);
        expect(wrongNameResponse.status).toBe(400);
        expect(wrongNameResponse.headers.get('set-cookie')).toBeNull();
      }
    } finally {
      await close(app);
    }
  });

  it('rejects invalid expiration overrides without issuing a refresh cookie', async () => {
    const application = await start(config);
    try {
      const login = await loginQuery(config.admin?.username || '', 'admin');
      const [, token] = getCookiesToken(login.headers.get('set-cookie') || '');
      const response = await refreshTokenRequest(token, '500ms');
      expect(response.status).toBe(400);
      expect(response.headers.get('set-cookie')).toBeNull();
    } finally {
      await close(application);
    }
  });

  it('should reject invalid refresh tokens without setting a cookie', async () => {
    const app = await start(config);
    try {
      const response = await refreshTokenRequest('invalid-token');
      expect(response.status).toBe(400);
      expect(response.headers.get('set-cookie')).toBeNull();
    } finally {
      await close(app);
    }
  });

  it('should return tokens with expiration from config', async () => {
    const app = await start({
      ...config,
      authToken: { ...config.authToken, expiresIn: '1d' },
      refreshToken: {
        ...config.refreshToken,
        cookieSecure: false,
        cookieSameSite: 'lax',
        expiresIn: '2d',
        secret: config.refreshToken?.secret || '',
        cookieName: config.refreshToken?.cookieName || '',
      },
    });
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    const loginResponse = await loginQuery(ldapUser.username, ldapUser.password);
    const loginCookies = loginResponse.headers.get('Set-Cookie');
    if (!loginCookies) {
      fail('Should send cookies via GQL login');
    }
    const [_, loginRefreshTokenValue] = getCookiesToken(loginCookies);
    const refreshTokenResponse = await refreshTokenRequest(loginRefreshTokenValue);
    await close(app);
    await ldapServer.close();

    const refreshToken = await refreshTokenResponse.json();
    const cookies = refreshTokenResponse.headers.get('set-cookie');
    if (!cookies) {
      fail('No cookies in the response!');
    }
    const [cookieName, refreshTokenValue] = getCookiesToken(cookies);
    const decodedRefreshToken: IVerifiedToken = jwtDecode(refreshTokenValue);
    const refreshTokenExpiration = new Date(decodedRefreshToken.exp * 1000);

    expect(cookieName).toEqual('refreshToken');
    expect(refreshTokenExpiration).toEqual(new Date('2023-01-03'));
    expect(refreshToken).toEqual({
      accessToken:
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhdHRyaWJ1dGVzIjp7ImRpc3BsYXlOYW1lIjoiU05PVyBKb2huIiwibWVtYmVyT2YiOlsiQWRtaW5zIiwiQXVkaXQiXSwiZGlzdGluZ3Vpc2hlZE5hbWUiOiJDTj1Kb2huIFNub3csQ049VXNlcnMsREM9ZXhhbXBsZSxEQz1jb20ifSwidXNlcm5hbWUiOiJ1c2VyIiwiaWF0IjoxNjcyNTMxMjAwLCJleHAiOjE2NzI2MTc2MDB9.UVNQlnbtV_41wvT2PgUNEcdyW24wlK1EwhJfGGGie10',
      expiresIn: 'Mon, 02 Jan 2023 00:00:00 GMT',
    });
  });

  it('should return tokens with custom expiration', async () => {
    const app = await start({
      ...config,
      authToken: { ...config.authToken, expiresIn: '1d' },
      refreshToken: {
        ...config.refreshToken,
        cookieSecure: false,
        cookieSameSite: 'lax',
        expiresIn: '2d',
        secret: config.refreshToken?.secret || '',
        cookieName: config.refreshToken?.cookieName || '',
      },
    });
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    const loginResponse = await loginQuery(ldapUser.username, ldapUser.password);
    const loginCookies = loginResponse.headers.get('Set-Cookie');
    if (!loginCookies) {
      fail('Should send cookies via GQL login');
    }
    const [_, loginRefreshTokenValue] = getCookiesToken(loginCookies);
    const refreshTokenResponse = await refreshTokenRequest(loginRefreshTokenValue, '1d');
    await close(app);
    await ldapServer.close();

    const refreshToken = await refreshTokenResponse.json();
    const cookies = refreshTokenResponse.headers.get('set-cookie');
    if (!cookies) {
      fail('No cookies in the response!');
    }
    const [cookieName, refreshTokenValue] = getCookiesToken(cookies);
    const decodedRefreshToken: IVerifiedToken = jwtDecode(refreshTokenValue);
    const refreshTokenExpiration = new Date(decodedRefreshToken.exp * 1000);

    expect(cookieName).toEqual('refreshToken');
    expect(refreshTokenExpiration).toEqual(new Date('2023-01-02'));
    expect(refreshToken).toEqual({
      accessToken:
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhdHRyaWJ1dGVzIjp7ImRpc3BsYXlOYW1lIjoiU05PVyBKb2huIiwibWVtYmVyT2YiOlsiQWRtaW5zIiwiQXVkaXQiXSwiZGlzdGluZ3Vpc2hlZE5hbWUiOiJDTj1Kb2huIFNub3csQ049VXNlcnMsREM9ZXhhbXBsZSxEQz1jb20ifSwidXNlcm5hbWUiOiJ1c2VyIiwiaWF0IjoxNjcyNTMxMjAwLCJleHAiOjE2NzI2MTc2MDB9.UVNQlnbtV_41wvT2PgUNEcdyW24wlK1EwhJfGGGie10',
      expiresIn: 'Mon, 02 Jan 2023 00:00:00 GMT',
    });
  });
});
