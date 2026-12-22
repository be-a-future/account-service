import { applyTraceIdAndCorrelationId, loggerMocked } from '@bafx/logger';
import { isLeft } from '@bafx/utils';
import { serverMock } from 'ldap-mock';
import ldap from 'ldapjs';
import { bind, getClient, search, searchResult, unbind } from '../methods';
import { clientMockSettings, optionsMock, user } from './mocks';

const logger = applyTraceIdAndCorrelationId('trace-id', 'correlation-id', loggerMocked);

describe('bind operation', () => {
  const clientOptions = { url: clientMockSettings.serverUrl, timeout: 1000, connectTimeout: 1000 };

  it('should return invalidDn', async () => {
    const server = await serverMock();
    const client = await getClient(clientMockSettings, logger, clientOptions);

    if (isLeft(client)) {
      fail(`failed: ${client.value.message}`);
    }

    const bindUser = await bind(clientMockSettings, logger, client.value, 'xx', 'xx');
    await unbind(clientMockSettings, logger, client.value);

    await server.close();
    expect(isLeft(bindUser) && bindUser.value.message).toEqual('Invalid Dn Syntax');
  });

  it('should fail with InvalidCredentialsError when wrong password used', async () => {
    const server = await serverMock();
    const client = await getClient(clientMockSettings, logger, clientOptions);

    if (isLeft(client)) {
      fail(`failed: ${client.value.message}`);
    }
    const bindUser = await bind(clientMockSettings, logger, client.value, user.distinguishedName, 'xx');
    await unbind(clientMockSettings, logger, client.value);
    await server.close();

    expect(isLeft(bindUser) && bindUser.value).toEqual(new ldap.InvalidCredentialsError('80090308: LdapErr: DSID-0C09044E, comment: AcceptSecurityContext error, data 52e, v2580'));
  });

  it('should fail to bind user when user wrong dn', async () => {
    const server = await serverMock();
    const client = await getClient(clientMockSettings, logger, clientOptions);

    if (isLeft(client)) {
      fail(`failed: ${client.value.message}`);
    }

    const binded = await bind(clientMockSettings, logger, client.value, 'CN=wrong User, DC=example, DC=com', 'password');
    await unbind(clientMockSettings, logger, client.value);
    await server.close();

    expect(isLeft(binded) && binded.value).toEqual(new ldap.InvalidCredentialsError('80090308: LdapErr: DSID-0C09044E, comment: AcceptSecurityContext error, data 52e, v2580'));
  });

  it('search should work when bounded as another user', async () => {
    const server = await serverMock();

    const client = await getClient(clientMockSettings, logger, clientOptions);

    if (isLeft(client)) {
      fail('Failed to get AD client');
    }

    await bind(clientMockSettings, logger, client.value, user.distinguishedName, user.password);

    const searchedUser = await search(clientMockSettings, logger, client.value, clientMockSettings.suffix, {
      ...optionsMock,
      filter: `(&(objectCategory=person)(objectClass=user)(sAMAccountName=${user.username}))`,
    });

    await unbind(clientMockSettings, logger, client.value);

    await server.close();

    if (isLeft(searchedUser)) {
      fail('Failed search user');
    }

    const result = searchResult(searchedUser.value);

    expect(result).toEqual([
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
});
