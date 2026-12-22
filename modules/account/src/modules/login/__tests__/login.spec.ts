import jwtDecode from 'jwt-decode';
import ms from 'ms';
import { close, config, getCookiesToken, ldapConfig, ldapServerMock, ldapUser, loginQuery, refreshTokenRequest, start } from '../../../../test/helpers';
import { IVerifiedToken } from '../../token/interfaces';

describe('login', () => {
  it('authenticates with only public attributes requested', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    try {
      const response = await loginQuery(ldapUser.username, ldapUser.password, ['displayName', 'mail', 'memberOf']);
      const { data } = await response.json();
      expect(data.login.username).toBe(ldapUser.username);
      expect(data.login.key).toBeUndefined();
    } finally {
      await close(app);
      await ldapServer.close();
    }
  });

  it('returns error when invalid password', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, memberOf: ['CN=admin,CN=Groups,DC=example,DC=com', 'CN=users,CN=Groups,DC=example,DC=com'] }]);

    const response = await loginQuery(ldapUser.username, 'wrong');

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(data.login).toEqual({
      key: 'data 52e',
      message: 'invalid credentials',
      messageLocal: 'Špatné přihlašovací údaje',
    });
  });

  it('returns error when invalid user', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, memberOf: ['CN=admins,CN=Groups,DC=example,DC=com', 'CN=users,CN=Groups,DC=example,DC=com'] }]);

    const response = await loginQuery('xx', 'password');

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(response.ok).toEqual(true);
    expect(data.login).toEqual({
      key: 'data 525',
      message: 'user not found',
      messageLocal: 'Uživatel nenalezen',
    });
  });

  it('return account is locked out LDAP error ', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, accountLocked: true }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(data.login).toEqual({ key: 'data 775', message: 'user account locked', messageLocal: 'Uživatelský účet zamčen' });
  });

  it('return password is expired LDAP error ', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, passwordExpired: true }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(data.login).toEqual({ key: 'data 532', message: 'password expired', messageLocal: 'Platnost hesla vypršela' });
  });

  it('return account is disabled LDAP error ', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, accountDisabled: true }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(data.login).toEqual({ key: 'data 533', message: 'account disabled', messageLocal: 'Uživatelský účet je zakázán' });
  });

  it('return account is expired LDAP error ', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, accountExpired: true }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(data.login).toEqual({ key: 'data 701', message: 'account expired', messageLocal: 'Uživatelský účet expiroval' });
  });

  it('return logon hours LDAP error ', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, logonHours: true }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(data.login).toEqual({
      key: 'data 530',
      message: 'not permitted to logon at this time',
      messageLocal: 'Přihlášení není v této době povoleno',
    });
  });

  it('return logon on this workstation LDAP error ', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, logonWorkstation: true }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(data.login).toEqual({
      key: 'data 531',
      message: 'not permitted to logon at this workstation',
      messageLocal: 'Přihlášení z tohoto zařízení není povoleno',
    });
  });

  it('return password must reset LDAP error ', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, pwdReset: true }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(data.login).toEqual({ key: 'data 773', message: 'user must reset password', messageLocal: 'Uživatel musí změnit heslo' });
  });

  it('should fail to login when user not in allow list', async () => {
    const app = await start({ ...config, usersAllowList: ['a'] });
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);
    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);
    const parsed = await response.json();
    expect(parsed.data.login).toEqual({
      key: 'data 52f',
      message: 'not allowed to login',
      messageLocal: 'Přihlášení není povoleno pro tento uživatelský účet',
    });
  });

  it('should not login when diacritic characters are present in username', async () => {
    const app = await start(config);
    const user = { ...ldapUser, username: 'šž337666' };
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...user, username: 'sz337666' }]);
    const loginResponse = await loginQuery(user.username, user.password);

    await close(app);
    await ldapServer.close();

    expect(await loginResponse.json()).toEqual({
      data: {
        login: {
          key: 'data 525',
          message: 'user not found',
          messageLocal: 'Uživatel nenalezen',
        },
      },
    });
  });

  it('should login as admin', async () => {
    const app = await start(config);

    const response = await loginQuery(config.admin?.username as string, 'admin');

    await close(app);
    expect(response.status).toEqual(200);

    const { data } = await response.json();
    expect(data.login).toMatchObject({ isAdmin: true, username: 'Joe' });
    expect(data.login.accessToken.token).toBeTruthy();
  });

  it('should login as user', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, memberOf: ['CN=admins,CN=Groups,DC=example,DC=com', 'CN=users,CN=Groups,DC=example,DC=com'] }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);
    expect(response.ok).toEqual(true);

    const { data } = await response.json();
    expect(data.login.accessToken.token).toBeTruthy();
    expect(data.login).toMatchObject({
      username: 'user',
      isAdmin: null,
      attributes: {
        displayName: 'SNOW John',
        distinguishedName: 'CN=John Snow,CN=Users,DC=example,DC=com',
      },
    });
  });

  it('should success to login when user is in allow list', async () => {
    const app = await start({ ...config, usersAllowList: ['arya', 'john', ldapUser.username] });
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, memberUid: ['randomUid'] }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password, ['displayName', 'memberOf', 'distinguishedName', 'memberUid']);

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(jwtDecode(parsed.data.login.accessToken.token)).toMatchObject({
      attributes: {
        displayName: 'SNOW John',
        distinguishedName: 'CN=John Snow,CN=Users,DC=example,DC=com',
        memberOf: ['Admins', 'Audit'],
        memberUid: ['randomUid'],
      },
      username: ldapUser.username,
    });
    expect(parsed.data.login.error).toEqual(undefined);
  });

  it('should login', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, memberOf: ['CN=1,CN=Groups,DC=example,DC=com', 'CN=4,CN=Groups,DC=example,DC=com'] }]);

    const response = await loginQuery(ldapUser.username, ldapUser.password);

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(jwtDecode(parsed.data.login.accessToken.token)).toMatchObject({
      attributes: {
        displayName: 'SNOW John',
        distinguishedName: 'CN=John Snow,CN=Users,DC=example,DC=com',
        memberOf: ['1', '4'],
      },
      username: ldapUser.username,
    });
    expect(parsed.data.login.error).toEqual(undefined);
  });

  it('should login and check accessToken in GQL response', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    const now = new Date();
    const loginResponse = await loginQuery(ldapUser.username, ldapUser.password);

    const loginCookies = loginResponse.headers.get('set-cookie');
    if (!loginCookies) {
      fail('Should send cookies via GQL login');
    }
    await close(app);
    await ldapServer.close();

    expect(loginResponse.status).toEqual(200);
    const parsed = await loginResponse.json();
    expect(parsed.data.login.error).toEqual(undefined);

    const accessToken = parsed.data.login.accessToken;
    expect(accessToken.token).not.toBeNull();
    expect(new Date(accessToken.expiresIn).getTime()).toBeLessThanOrEqual(now.setSeconds(now.getSeconds() + ms(config.authToken.expiresIn)).valueOf());
  });

  it('should login and receive refresh token in header', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    const loginResponse = await loginQuery(ldapUser.username, ldapUser.password);
    const loginCookies = loginResponse.headers.get('Set-Cookie');
    if (!loginCookies) {
      fail('Should send cookies via GQL login');
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const [_, loginRefreshTokenValue] = getCookiesToken(loginCookies);

    const now = new Date();
    const refreshTokenResponse = await refreshTokenRequest(loginRefreshTokenValue);
    const refreshToken = await refreshTokenResponse.json();

    await close(app);
    await ldapServer.close();
    expect(refreshTokenResponse.status).toEqual(200);
    expect(refreshToken.token).not.toBeNull();

    const cookies = refreshTokenResponse.headers.get('set-cookie');
    if (!cookies) {
      fail('No cookies in the response!');
    }
    const [cookieName, refreshTokenValue] = getCookiesToken(cookies);
    const decodedRefreshToken: IVerifiedToken = jwtDecode(refreshTokenValue);

    expect(cookieName).toEqual('refreshToken');
    expect(decodedRefreshToken).toMatchObject({
      attributes: {
        displayName: 'SNOW John',
        distinguishedName: 'CN=John Snow,CN=Users,DC=example,DC=com',
        memberOf: ['Admins', 'Audit'],
      },
      username: 'user',
    });
    if (!config?.refreshToken?.expiresIn) {
      fail('Refresh token not set');
    }
    expect(new Date(decodedRefreshToken.exp).getTime()).toBeLessThanOrEqual(now.setSeconds(now.getSeconds() + ms(config.refreshToken.expiresIn)).valueOf());
  });
});
