import fetch from 'node-fetch';
import { close, config, getAdminAccessToken, ldapConfig, ldapServerMock, ldapUser, loginQuery, start } from '../../../../test/helpers';

describe('me', () => {
  it('should return null when token missing', async () => {
    const app = await start(config);

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    await close(app);
    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.data.me).toEqual(null);
    expect(parsed.errors).toMatchObject([
      {
        extensions: {
          code: 'UNAUTHENTICATED',
        },
        message: 'Missing token',
      },
    ]);
  });

  it('should return null when wrong token', async () => {
    const app = await start(config);

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer xxx' },
    });

    await close(app);
    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.data.me).toEqual(null);
    expect(parsed.errors).toMatchObject([
      {
        extensions: {
          code: 'UNAUTHENTICATED',
        },
        message: 'Failed to verify user: jwt malformed',
      },
    ]);
  });

  it('should return admin info despite allow list is defined', async () => {
    const app = await start(config);
    const accessToken = await getAdminAccessToken();

    await close(app);
    const app2 = await start({ ...config, usersAllowList: ['vecna'] });

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
              isAdmin
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    });
    await close(app2);
    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.data.me).toEqual({ isAdmin: true, username: 'Joe' });
  });

  it('should fail to get user info, when user not on allow list', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);

    const accessToken = await loginQuery(ldapUser.username, ldapUser.password);
    const token = await accessToken.json();

    await close(app);
    const app2 = await start({ ...config, usersAllowList: ['vecna'] });

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.data.login.accessToken.token}` },
    });
    await close(app2);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.data.me).toBeNull();
    expect(parsed.errors[0].message).toEqual('User "user" is not allowed');
  });

  it('should return admin info', async () => {
    const app = await start(config);
    const accessToken = await getAdminAccessToken();

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
              isAdmin
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    });
    await close(app);
    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data).toEqual({ me: { username: 'Joe', isAdmin: true } });
  });

  it('should login and verify user info', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, mail: 'example@example.local' }]);

    const loginResponse = await loginQuery(ldapUser.username, ldapUser.password);
    const login = await loginResponse.json();

    const me = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
              attributes {
                displayName
                memberOf
                mail
              }
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.login.accessToken.token}` },
    });

    await close(app);
    await ldapServer.close();

    expect(loginResponse.status).toEqual(200);
    expect(login.data.login.accessToken.token).not.toBeNull();

    expect(me.status).toEqual(200);
    const parsed = await me.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data).toEqual({
      me: {
        attributes: {
          displayName: 'SNOW John',
          mail: 'example@example.local',
          memberOf: ['Admins', 'Audit'],
        },
        username: 'user',
      },
    });
  });

  it('should login and verify user info when user is on allow list', async () => {
    const app = await start({ ...config, usersAllowList: [ldapUser.username, 'vecna'] });
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);

    const loginResponse = await loginQuery(ldapUser.username, ldapUser.password);
    const login = await loginResponse.json();

    const me = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.login.accessToken.token}` },
    });

    await close(app);
    await ldapServer.close();

    expect(loginResponse.status).toEqual(200);
    expect(login.data.login.accessToken.token).not.toBeNull();

    expect(me.status).toEqual(200);
    const parsed = await me.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data).toEqual({ me: { username: 'user' } });
  });

  it('should fail to verify user info when user is not in allowed groups', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    const loginResponse = await loginQuery(ldapUser.username, ldapUser.password);
    const login = await loginResponse.json();
    await close(app);
    await ldapServer.close();

    const app2 = await start({ ...config, groupsAllowList: ['x'] });
    const ldapServer2 = await ldapServerMock(1234, ldapConfig, [ldapUser]);

    const me = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.login.accessToken.token}` },
    });

    await close(app2);
    await ldapServer2.close();

    expect(loginResponse.status).toEqual(200);
    expect(login.data.login.accessToken.token).not.toBeNull();

    expect(me.status).toEqual(200);
    const parsed = await me.json();
    expect(parsed.errors[0].message).toEqual('Uživatel není v povolených skupinách');
  });

  it('should return admin info despite group allow list is defined', async () => {
    const app = await start(config);
    const accessToken = await getAdminAccessToken();
    await close(app);

    const app2 = await start({ ...config, groupsAllowList: ['x', 'n', 'y'] });
    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
              isAdmin
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    });
    await close(app2);
    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.data.me).toEqual({ isAdmin: true, username: 'Joe' });
  });

  it('should return user info when user has group in group allow list', async () => {
    const app = await start({ ...config, groupsAllowList: ['a', 'b', 'Audit', 'c'] });
    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, mail: 'example@example.local' }]);

    const loginResponse = await loginQuery(ldapUser.username, ldapUser.password);
    const login = await loginResponse.json();

    const me = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      body: JSON.stringify({
        query: `
          query {
            me {
              username
              attributes {
                displayName
                memberOf
                mail
              }
            }
          }
        `,
      }),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.login.accessToken.token}` },
    });

    await close(app);
    await ldapServer.close();

    expect(loginResponse.status).toEqual(200);
    expect(login.data.login.accessToken.token).not.toBeNull();

    expect(me.status).toEqual(200);
    const parsed = await me.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data).toEqual({
      me: {
        attributes: {
          displayName: 'SNOW John',
          mail: 'example@example.local',
          memberOf: ['Admins', 'Audit'],
        },
        username: 'user',
      },
    });
  });
});
