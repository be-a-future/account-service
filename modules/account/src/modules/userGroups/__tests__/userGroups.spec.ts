import fetch from 'node-fetch';
import { close, config, getAdminAccessToken, ldapConfig, ldapServerMock, ldapUser, start } from '../../../../test/helpers';
import { IPostProcess } from '../../postProcess/interfaces';

const groupsQuery = (username: string, postProcess?: IPostProcess['memberOf']) =>
  JSON.stringify({
    variables: {
      search: {
        filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${username}))`,
        scope: 'sub',
      },
      postProcess,
    },
    query: `query UserGroups($search: SearchInput!, $postProcess: MemberOfPostProcessInput) {
  userGroups(search: $search, postProcess: $postProcess) {
    ... on UserGroups {
      groups
    }
    ... on AccountError {
      key
      message
      messageLocal
    }
  }
}`,
  });

describe('userGroups', () => {
  it('should fail when  no accessToken is passed in headers ', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, []);

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: groupsQuery('joe'),
    });

    await close(app);
    await ldapServer.close();

    const parsed = await response.json();
    expect(parsed.data.userGroups).toBeNull();
    expect(parsed.errors.length).toEqual(1);
    expect(parsed.errors[0].message).toEqual('Missing token');
  });

  it('should fail when wrong auth token is passed in headers ', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, []);

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        Authorization: `Bearer xx`,
        'Content-Type': 'application/json',
      },
      body: groupsQuery('joe'),
    });

    await close(app);
    await ldapServer.close();

    const parsed = await response.json();
    expect(parsed.data.userGroups).toBeNull();
    expect(parsed.errors.length).toEqual(1);
    expect(parsed.errors[0].message).toEqual('Failed to verify user: jwt malformed');
  });

  it('should fail when LDAP server is not running', async () => {
    const app = await start(config);

    const accessToken = await getAdminAccessToken();
    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: groupsQuery('ema'),
    });

    await close(app);

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.userGroups).toEqual({
      key: 'data',
      message: 'connectRefused: connect ECONNREFUSED 0.0.0.0:1234',
      messageLocal: 'Vyhledání uživatele se nezdařilo',
    });
  });

  it('should return error on wrong LDAP filter', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, []);

    const accessToken = await getAdminAccessToken();
    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        variables: {
          search: {
            filter: `xxx`,
            scope: 'sub',
          },
        },
        query: `
        query UserGroups($search: SearchInput!, $postProcess: MemberOfPostProcessInput) {
          userGroups(search: $search, postProcess: $postProcess) {
            ... on UserGroups {
              groups
            }
            ... on AccountError {
              key
              message
              messageLocal
            }
          }
        }`,
      }),
    });

    await close(app);
    await ldapServer.close();

    const parsed = await response.json();
    expect(parsed.errors).toBeUndefined();
    expect(parsed.data.userGroups).toEqual({
      key: 'data',
      message: 'Search error: invalid expression',
      messageLocal: 'Vyhledání uživatele se nezdařilo',
    });
  });

  it('should return [] when no user found', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, []);

    const accessToken = await getAdminAccessToken();
    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: groupsQuery('xx'),
    });

    await close(app);
    await ldapServer.close();

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.userGroups).toEqual({ groups: [] });
  });

  it('should return [] when user with no groups found', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [
      {
        password: 'password',
        username: 'joe',
        givenName: 'Joe',
        sn: 'Doe',
        displayName: 'DOE Joe',
        memberOf: [],
        userPrincipalName: 'joe@example.com',
        distinguishedName: 'CN=DOE Joe,CN=Users,DC=example,DC=com',
      },
    ]);

    const accessToken = await getAdminAccessToken();
    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: groupsQuery('joe'),
    });

    await close(app);
    await ldapServer.close();

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.userGroups).toEqual({ groups: [] });
  });

  it('should return group', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [
      {
        password: 'password',
        username: 'joe',
        givenName: 'Joe',
        sn: 'Doe',
        displayName: 'DOE Joe',
        memberOf: ['CN=A,CN=Groups,DC=example,DC=com'],
        userPrincipalName: 'joe@example.com',
        distinguishedName: 'CN=DOE Joe,CN=Users,DC=example,DC=com',
      },
    ]);

    const accessToken = await getAdminAccessToken();
    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: groupsQuery('joe'),
    });

    await close(app);
    await ldapServer.close();

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.userGroups).toEqual({ groups: ['CN=A,CN=Groups,DC=example,DC=com'] });
  });

  it('should find user and return his beautified parent groups', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [
      ldapUser,
      {
        password: 'password',
        username: 'user2',
        givenName: 'Arya',
        sn: 'Stark',
        displayName: 'STARK Arya',
        memberOf: ['CN=Child-Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        userPrincipalName: 'user2@example.com',
        distinguishedName: 'CN=Stark Arya,CN=Users,DC=example,DC=com',
      },
    ]);

    const accessToken = await getAdminAccessToken();
    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: groupsQuery('user2', {
        beautify: true,
      }),
    });

    await close(app);
    await ldapServer.close();

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.userGroups).toEqual({ groups: ['Parent-Admins', 'Audit'] });
  });

  it('should find nested groups which has more memberOf results', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(
      1234,
      ldapConfig,
      [
        ldapUser,
        {
          password: 'password',
          username: 'user2',
          givenName: 'Arya',
          sn: 'Stark',
          displayName: 'STARK Arya',
          memberOf: ['CN=Child,CN=Groups,DC=example,DC=com'],
          userPrincipalName: 'user2@example.com',
          distinguishedName: 'CN=Stark Arya,CN=Users,DC=example,DC=com',
        },
      ],
      [
        {
          name: 'CN=Parent,OU=Groups,CN=example,CN=com',
          children: [
            { name: 'CN=X,OU=Groups,CN=example,CN=com' },
            { name: 'CN=Child,CN=Groups,DC=example,DC=com' },
            { name: 'CN=Child2,OU=Groups,CN=example,CN=com' },
            { name: 'CN=Y,OU=Groups,CN=example,CN=com' },
          ],
        },
        { name: 'CN=A,OU=Groups,CN=example,CN=com' },
      ],
    );

    const accessToken = await getAdminAccessToken();
    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: groupsQuery('user2', {
        beautify: true,
      }),
    });

    await close(app);
    await ldapServer.close();

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.userGroups).toEqual({ groups: ['Parent'] });
  });
});
