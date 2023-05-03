import jwtDecode from 'jwt-decode';
import { IVerifiedToken } from '../modules/token/interfaces';
import { close, config, getCookiesToken, ldapConfig, ldapServerMock, ldapUser, loginQuery, refreshTokenRequest, start } from '../testHelpers';
import SpyInstance = jest.SpyInstance;

describe('refreshToken', () => {
  let dateNowSpy: SpyInstance;
  beforeAll(() => {
    dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => new Date('2023-01-01').getTime());
  });

  afterAll(() => {
    dateNowSpy.mockRestore();
  });

  it('should return tokens with expiration from config', async () => {
    const app = await start({
      ...config,
      authToken: { ...config.authToken, expiresIn: '1d' },
      refreshToken: { ...config.refreshToken, expiresIn: '2d', secret: config.refreshToken?.secret || '', cookieName: config.refreshToken?.cookieName || '' },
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
      refreshToken: { ...config.refreshToken, expiresIn: '2d', secret: config.refreshToken?.secret || '', cookieName: config.refreshToken?.cookieName || '' },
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
