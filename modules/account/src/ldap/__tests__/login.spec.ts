import { applyTraceIdAndCorrelationId, loggerMocked } from '@bafx/logger';
import { isLeft, isRight } from '@bafx/utils';
import { IServerConfig, serverMock } from 'ldap-mock';
import ldap from 'ldapjs';
import { config } from '../../../test/helpers';
import { IConfig } from '../../interfaces';
import { toAccountError } from '../../modules/accountError/tools';
import activeDirectoryClient from '../sdk';
import { clientMockSettings, optionsMock, serverConfigMock, user } from './mocks';

const logger = applyTraceIdAndCorrelationId('trace-id', 'correlation-id', loggerMocked);

describe('active directory login', () => {
  it('authenticates without callers requesting internal bind or group attributes', async () => {
    const server = await serverMock();
    try {
      const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings, groupsAllowList: ['Admins'] }).login(logger, user.password, {
        filter: '(sAMAccountName=user)',
        scope: 'sub',
        attributes: ['displayName'],
      });
      expect(isRight(result)).toBe(true);
      expect(result.value).toEqual({ displayName: ['SNOW John'] });
    } finally {
      await server.close();
    }
  });

  it('rejects users outside allowed groups even when memberOf is not requested', async () => {
    const server = await serverMock();
    try {
      const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings, groupsAllowList: ['Other'] }).login(logger, user.password, {
        filter: '(sAMAccountName=user)',
        scope: 'sub',
        attributes: ['displayName'],
      });
      expect(isLeft(result)).toBe(true);
      expect(result.value).toEqual(new Error('not-in-allowed-groups'));
    } finally {
      await server.close();
    }
  });

  it('rejects missing filters before attempting an LDAP connection', async () => {
    const result = await activeDirectoryClient(config).login(logger, user.password);
    expect(isLeft(result)).toBe(true);
    expect(result.value).toEqual(new Error('Login LDAP filter must not be empty'));
  });

  it('rejects empty passwords before attempting an LDAP connection', async () => {
    const result = await activeDirectoryClient(config).login(logger, '', optionsMock);
    expect(isLeft(result)).toBe(true);
    expect(result.value).toEqual(new Error('Login password must not be empty'));
  });

  it('returns error when provided user credentials are incorrect', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).login(logger, 'xx', {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
    });
    await server.close();

    expect(isLeft(result)).toEqual(true);
    expect(result.value).toEqual(new ldap.InvalidCredentialsError('80090308: LdapErr: DSID-0C09044E, comment: AcceptSecurityContext error, data 52e, v2580'));
  });

  it('returns all LDAP attributes when property attributes is not specified in request', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).login(logger, user.password, {
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
      scope: 'sub',
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual({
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
    });
  });

  it('returns {} when attributes prop in request is []', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).login(logger, user.password, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
      attributes: [],
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual({});
  });

  it('returns only some attributes', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).login(logger, user.password, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
      attributes: ['sn', 'givenName', 'distinguishedName'],
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual({
      givenName: ['John'],
      sn: ['Snow'],
      distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
    });
  });

  it('returns user details when all goes right', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).login(logger, user.password, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual({
      distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
      mail: ['joe@email'],
      telephoneNumber: ['123456789'],
      givenName: ['John'],
      sn: ['Snow'],
      memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
      userPrincipalName: ['user@example.com'],
    });
  });

  it('returns user details when all goes right with different AD structure', async () => {
    const clientConfig: IConfig = {
      ...config,
      ldap: {
        ...clientMockSettings,
        usersBaseDN: 'OU=Users,OU=Marketing,OU=Divisions,DC=example,DC=com',
        bindDN: 'CN=Domain Admin,OU=Users,OU=Marketing,OU=Divisions,DC=example,DC=com',
      },
    };

    const serverConfig: IServerConfig = {
      ...serverConfigMock,
      usersBaseDN: 'OU=Users,OU=Marketing,OU=Divisions,DC=example,DC=com',
      bindDN: 'CN=Domain Admin,OU=Users,OU=Marketing,OU=Divisions,DC=example,DC=com',
    };
    const server = await serverMock(serverConfig);
    const result = await activeDirectoryClient(clientConfig).login(logger, user.password, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
    });
    await server.close();

    if (isLeft(result)) {
      fail(`failed: ${result.value.message}`);
    }

    expect(result.value).toEqual({
      distinguishedName: ['CN=John Snow,OU=Users,OU=Marketing,OU=Divisions,DC=example,DC=com'],
      mail: ['joe@email'],
      telephoneNumber: ['123456789'],
      givenName: ['John'],
      sn: ['Snow'],
      memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
      userPrincipalName: ['user@example.com'],
    });
  });

  it('returns user details when all goes right with userPrincipalName', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).login(logger, user.password, {
      ...optionsMock,
      filter: '(&(objectcategory=user)(userPrincipalName=user@example.com))',
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual({
      distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
      mail: ['joe@email'],
      telephoneNumber: ['123456789'],
      givenName: ['John'],
      sn: ['Snow'],
      memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
      userPrincipalName: ['user@example.com'],
    });
  });

  it('returns all user properties when no attributes passed in', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings }).login(logger, user.password, {
      filter: '(&(objectcategory=user)(userPrincipalName=user@example.com))',
      scope: 'sub',
      attributes: ['displayName', 'distinguishedName', 'mail', 'telephoneNumber', 'givenName', 'password', 'sn', 'memberOf', 'userPrincipalName', 'username'],
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual({
      displayName: ['SNOW John'],
      distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
      mail: ['joe@email'],
      telephoneNumber: ['123456789'],
      givenName: ['John'],
      password: ['password'],
      sn: ['Snow'],
      memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
      userPrincipalName: ['user@example.com'],
      username: ['user'],
    });
  });

  it('should fail to login when user is not in allowed groups', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings, groupsAllowList: ['XXX'] }).login(logger, user.password, {
      ...optionsMock,
      filter: '(&(objectcategory=user)(userPrincipalName=user@example.com))',
      attributes: ['distinguishedName', 'memberOf'],
    });
    await server.close();

    if (isRight(result)) {
      fail('Should not success');
    }

    expect(result.value).toEqual(Error('not-in-allowed-groups'));
    expect(toAccountError(result.value, 'x')).toEqual({
      key: 'not-in-allowed-groups',
      message: 'not in allowed groups',
      messageLocal: 'Uživatel není v povolených skupinách',
    });
  });

  it('should login when user is in allowed groups', async () => {
    const server = await serverMock();
    const result = await activeDirectoryClient({ ...config, ldap: clientMockSettings, groupsAllowList: ['XXX', 'Admins', 'y'] }).login(logger, user.password, {
      ...optionsMock,
      filter: '(&(objectcategory=user)(userPrincipalName=user@example.com))',
      attributes: ['distinguishedName', 'memberOf'],
    });
    await server.close();

    expect(isRight(result)).toEqual(true);
    expect(result.value).toEqual({
      distinguishedName: ['CN=John Snow,CN=Users,DC=example,DC=com'],
      memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
    });
  });
});
