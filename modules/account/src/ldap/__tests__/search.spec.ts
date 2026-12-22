import { applyTraceIdAndCorrelationId, loggerMocked } from '@bafx/logger';
import { isRight } from '@bafx/utils';
import { serverMock } from 'ldap-mock';
import { config } from '../../../test/helpers';
import activeDirectoryClient from '../sdk';
import { clientMockSettings, optionsMock, user } from './mocks';

const logger = applyTraceIdAndCorrelationId('trace-id', 'correlation-id', loggerMocked);

describe('active directory search', () => {
  it('should return [] when no user found', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      ...optionsMock,
      filter: '(&(objectCategory=person)(objectClass=user)(sAMAccountName=xx))',
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([]);
  });

  it('should search for user in Active Directory server', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([
      {
        distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
        givenName: ['John'],
        mail: ['joe@email'],
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        sn: ['Snow'],
        telephoneNumber: ['123456789'],
        userPrincipalName: ['user@example.com'],
      },
    ]);
  });

  it('should search for user without attributes in Active Directory server and should return all attributes', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      scope: 'sub',
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([
      {
        displayName: ['SNOW John'],
        distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
        givenName: ['John'],
        mail: ['joe@email'],
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        password: ['password'],
        sn: ['Snow'],
        telephoneNumber: ['123456789'],
        userPrincipalName: ['user@example.com'],
        username: ['user'],
      },
    ]);
  });

  it('should search for user in Active Directory server with search filter: *user', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=*${user.username}))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([
      {
        distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
        givenName: ['John'],
        mail: ['joe@email'],
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        sn: ['Snow'],
        telephoneNumber: ['123456789'],
        userPrincipalName: ['user@example.com'],
      },
    ]);
  });

  it('should search for user in Active Directory server with search filter: *user*', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=*${user.username}*))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([
      {
        distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
        givenName: ['John'],
        mail: ['joe@email'],
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        sn: ['Snow'],
        telephoneNumber: ['123456789'],
        userPrincipalName: ['user@example.com'],
      },
    ]);
  });

  it('should search for user in Active Directory server with search filter: *ser', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=*ser))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([
      {
        distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
        givenName: ['John'],
        mail: ['joe@email'],
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        sn: ['Snow'],
        telephoneNumber: ['123456789'],
        userPrincipalName: ['user@example.com'],
      },
    ]);
  });

  it('should search for user in Active Directory server with search filter: *s*', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=*s*))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([
      {
        distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
        givenName: ['John'],
        mail: ['joe@email'],
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        sn: ['Snow'],
        telephoneNumber: ['123456789'],
        userPrincipalName: ['user@example.com'],
      },
    ]);
  });

  it('should search for user in Active Directory server with search filter: us*', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=us*))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([
      {
        distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
        givenName: ['John'],
        mail: ['joe@email'],
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        sn: ['Snow'],
        telephoneNumber: ['123456789'],
        userPrincipalName: ['user@example.com'],
      },
    ]);
  });

  it('should search for user in Active Directory server with search filter: *s*', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=*s*))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([
      {
        distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
        givenName: ['John'],
        mail: ['joe@email'],
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
        sn: ['Snow'],
        telephoneNumber: ['123456789'],
        userPrincipalName: ['user@example.com'],
      },
    ]);
  });

  it('should search for user in Active Directory server and returns only memberOf attribute', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).search(logger, {
      ...optionsMock,
      attributes: ['memberOf'],
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([
      {
        memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
      },
    ]);
  });

  it('should search for 3 users when sizeLimit is 2', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: { ...clientMockSettings, searchPageSize: 2 } }).search(logger, {
      ...optionsMock,
      attributes: ['username'],
      filter: `(&(objectClass=user)(sAMAccountName=*))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual([{ username: ['user'] }, { username: ['arya'] }, { username: ['tyrion'] }]);
  });
});
