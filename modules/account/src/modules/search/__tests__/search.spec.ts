import fetch from 'node-fetch';
import { close, config, getAdminAccessToken, ldapConfig, ldapServerMock, ldapUser, start } from '../../../../test/helpers';

const searchQuery = async (variables: object) => {
  const accessToken = await getAdminAccessToken();
  return fetch('http://0.0.0.0:3000', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      variables,
      query: `query Search($search: SearchInput!, $postProcess: MemberOfPostProcessInput, $memberUidPostProcess: MemberUidPostProcessInput) {
            search(search: $search) {
              ... on SearchSuccess {
                __typename
                result {
                  memberUid(postProcess: $memberUidPostProcess)
                  displayName
                  username
                  distinguishedName
                  givenName
                  memberOf(postProcess: $postProcess)
                  password
                  sn
                  userPrincipalName
                }
              }
              ... on AccountError {
                __typename
                key
                message
                messageLocal
              }
            }
          }`,
    }),
  });
};

describe('search', () => {
  it('should fail when no accessToken is passed in headers', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, []);

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        variables: {
          search: {
            filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=*u*))',
            scope: 'sub',
          },
        },
        query: `
          query Search($search: SearchInput!) {
            search(search: $search) {
              ... on SearchSuccess {
                __typename
                result {
                  displayName
                }
              }
              ... on AccountError {
                __typename
                key
                message
                messageLocal
              }
            }
          }
        `,
      }),
    });

    await close(app);
    await ldapServer.close();
    expect(response.status).toEqual(200);

    const parsed = await response.json();

    expect(parsed.data.search).toBeNull();
    expect(parsed.errors).toEqual([
      {
        extensions: {
          code: 'UNAUTHENTICATED',
        },
        locations: [
          {
            column: 13,
            line: 3,
          },
        ],
        message: 'Missing token',
        path: ['search'],
      },
    ]);
  });

  it('should fail when incorrect token used', async () => {
    const app = await start(config);
    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);

    const response = await fetch('http://0.0.0.0:3000', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer xx',
      },
      body: JSON.stringify({
        variables: {
          search: {
            filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=*u*))',
            scope: 'sub',
          },
        },
        query: `
          query Search($search: SearchInput!) {
            search(search: $search) {
              ... on SearchSuccess {
                __typename
                result {
                  displayName
                }
              }
              ... on AccountError {
                __typename
                key
                message
                messageLocal
              }
            }
          }
        `,
      }),
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.data.search).toEqual(null);
    expect(parsed.errors[0].message).toEqual('Failed to verify user: jwt malformed');
  });

  it('should fail to find a user when non-exist attribute "x" is being queried', async () => {
    const app = await start(config);

    const query = async (variables: object) => {
      const accessToken = await getAdminAccessToken();
      return fetch('http://0.0.0.0:3000', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          variables,
          query: `query Search($search: SearchInput!) {
            search(search: $search) {
              ... on SearchSuccess {
                __typename
                result {
                  displayName
                  x
                }
              }
              ... on AccountError {
                __typename
                key
                message
                messageLocal
              }
            }
          }`,
        }),
      });
    };

    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    const response = await query({
      search: {
        filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=user))',
        scope: 'sub',
      },
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(400);

    const parsed = await response.json();
    expect(parsed.errors[0].message).toEqual('Cannot query field "x" on type "UserAttributes".');
  });

  it('should return [] when no user found', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    const response = await searchQuery({
      search: {
        filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=api))',
        scope: 'sub',
      },
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.data.search.message).toEqual(undefined);
    expect(parsed.data.search.result).toEqual([]);
    expect(parsed.errors).toEqual(undefined);
  });

  it('should find a user and return null "lastLogon" attribute when it is empty on LDAP server', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);

    const query = async (variables: object) => {
      const accessToken = await getAdminAccessToken();
      return fetch('http://0.0.0.0:3000', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          variables,
          query: `query Search($search: SearchInput!) {
            search(search: $search) {
              ... on SearchSuccess {
                __typename
                result {
                  displayName
                  lastLogon
                }
              }
              ... on AccountError {
                __typename
                key
                message
                messageLocal
              }
            }
          }`,
        }),
      });
    };

    const response = await query({
      search: {
        filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=user))',
        scope: 'sub',
      },
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.search.message).toEqual(undefined);
    expect(parsed.data.search.result).toEqual([
      {
        displayName: 'SNOW John',
        lastLogon: null,
      },
    ]);
  });

  it('should find one user with postprocess', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    const response = await searchQuery({
      search: {
        filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=user))',
        scope: 'sub',
      },
      postProcess: {
        beautify: true,
      },
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.search.message).toEqual(undefined);
    expect(parsed.data.search.result).toEqual([
      {
        displayName: 'SNOW John',
        distinguishedName: 'CN=John Snow,CN=Users,DC=example,DC=com',
        givenName: 'John',
        memberOf: ['Admins', 'Audit'],
        password: 'password',
        sn: 'Snow',
        userPrincipalName: 'user@example.com',
        username: 'user',
        memberUid: null,
      },
    ]);
  });

  it('should find one user', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [ldapUser]);
    const response = await searchQuery({
      search: {
        filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=user))',
        scope: 'sub',
      },
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.search.message).toEqual(undefined);
    expect(parsed.data.search.result).toEqual([
      {
        displayName: 'SNOW John',
        distinguishedName: 'CN=John Snow,CN=Users,DC=example,DC=com',
        givenName: 'John',
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        password: 'password',
        sn: 'Snow',
        userPrincipalName: 'user@example.com',
        username: 'user',
        memberUid: null,
      },
    ]);
  });

  it('should successfully find user who has memberOf undefined and return null in memberOf', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [{ ...ldapUser, memberOf: undefined }]);
    const response = await searchQuery({
      search: {
        filter: '(&(objectClass=user)(sAMAccountName=use*))',
        scope: 'sub',
      },
      postProcess: { filter: '-', beautify: true },
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.search.message).toEqual(undefined);
    expect(parsed.data.search.result).toEqual([
      {
        displayName: 'SNOW John',
        distinguishedName: 'CN=John Snow,CN=Users,DC=example,DC=com',
        givenName: 'John',
        memberOf: null,
        password: 'password',
        sn: 'Snow',
        userPrincipalName: 'user@example.com',
        username: 'user',
        memberUid: null,
      },
    ]);
  });

  it('should find more users', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [
      ldapUser,
      {
        password: 'password',
        username: 'user2',
        givenName: 'Arya',
        sn: 'Stark',
        displayName: 'STARK Arya',
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        userPrincipalName: 'user2@example.com',
        distinguishedName: 'CN=Stark Arya,CN=Users,DC=example,DC=com',
      },
    ]);

    const response = await searchQuery({
      search: {
        filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=*u*))',
        scope: 'sub',
      },
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.search.__typename).toEqual('SearchSuccess');
    expect(parsed.data.search.message).toEqual(undefined);
    expect(parsed.data.search.result).toEqual([
      {
        displayName: 'SNOW John',
        distinguishedName: 'CN=John Snow,CN=Users,DC=example,DC=com',
        givenName: 'John',
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        password: 'password',
        sn: 'Snow',
        userPrincipalName: 'user@example.com',
        username: 'user',
        memberUid: null,
      },
      {
        displayName: 'STARK Arya',
        distinguishedName: 'CN=Arya Stark,CN=Users,DC=example,DC=com',
        givenName: 'Arya',
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        password: 'password',
        sn: 'Stark',
        userPrincipalName: 'user2@example.com',
        username: 'user2',
        memberUid: null,
      },
    ]);
  });

  it('should find user with beautified memberUid', async () => {
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [
      {
        password: 'password',
        username: 'user',
        givenName: 'Arya',
        sn: 'Stark',
        displayName: 'STARK Arya',
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        memberUid: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        userPrincipalName: 'user2@example.com',
        distinguishedName: 'CN=Stark Arya,CN=Users,DC=example,DC=com',
      },
    ]);

    const response = await searchQuery({
      search: {
        filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=user))',
        scope: 'sub',
      },
      memberUidPostProcess: { beautify: true },
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.search.__typename).toEqual('SearchSuccess');
    expect(parsed.data.search.message).toEqual(undefined);
    expect(parsed.data.search.result).toEqual([
      {
        displayName: 'STARK Arya',
        distinguishedName: 'CN=Arya Stark,CN=Users,DC=example,DC=com',
        givenName: 'Arya',
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        memberUid: ['Admins', 'Audit'],
        password: 'password',
        sn: 'Stark',
        userPrincipalName: 'user2@example.com',
        username: 'user',
      },
    ]);
  });

  it('should find user with custom attributes', async () => {
    const searchCustomAttributes = async (variables: object) => {
      const accessToken = await getAdminAccessToken();
      return fetch('http://0.0.0.0:3000', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          variables,
          query: `query Search($search: SearchInput!) {
            search(search: $search) {
              ... on SearchSuccess {
                __typename
                result {
                  DEPARTMENT
                  telephoneNumber
                }
              }
              ... on AccountError {
                __typename
                key
                message
                messageLocal
              }
            }
          }`,
        }),
      });
    };
    const app = await start(config);

    const ldapServer = await ldapServerMock(1234, ldapConfig, [
      {
        password: 'password',
        username: 'user',
        givenName: 'Arya',
        sn: 'Stark',
        displayName: 'STARK Arya',
        memberOf: [],
        memberUid: [],
        userPrincipalName: 'user2@example.com',
        distinguishedName: 'CN=Stark Arya,CN=Users,DC=example,DC=com',
        DEPARTMENT: 'hr',
        telephoneNumber: '123',
      },
    ]);

    const response = await searchCustomAttributes({
      search: {
        filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=user))',
        scope: 'sub',
      },
      memberUidPostProcess: { beautify: true },
    });

    await close(app);
    await ldapServer.close();

    expect(response.status).toEqual(200);

    const parsed = await response.json();
    expect(parsed.errors).toEqual(undefined);
    expect(parsed.data.search.__typename).toEqual('SearchSuccess');
    expect(parsed.data.search.message).toEqual(undefined);
    expect(parsed.data.search.result).toEqual([{ DEPARTMENT: 'hr', telephoneNumber: '123' }]);
  });
});
