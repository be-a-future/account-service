import { applyFunctionName, ILoggerWithTraceId } from '@falsy/logger';
import { head, isLeft, Left, Maybe, Nullable, Optional, Right } from 'fputils';
import { Client } from 'ldapjs';
import { IConfig, ILdapOptions } from '../interfaces';
import { hasUserAllowedGroup } from './allowGroups';
import { ILdapSDK, ILdapSDKConfig } from './interfaces';
import { bind, bindAndSearch, getAttribute, getAttributes, getClient, getUserAttributes, optionsWithPageLimit, searchResult, unbind } from './methods';

const getBindUsername = (objectName: Nullable<string>, distinguishedName: Optional<string>): Maybe<string> => {
  if (distinguishedName) {
    return Right(distinguishedName);
  }

  if (objectName) {
    return Right(objectName);
  }

  return Left(new Error(`Failed to get username for bind`));
};

const callUnbind = (config: ILdapSDKConfig, logger: ILoggerWithTraceId, client: Client) => ({ unBind: async () => unbind(config, logger, client) });

const sdk = (config: IConfig): ILdapSDK => ({
  login: async <T extends { [key: string]: string[] }>(logger: ILoggerWithTraceId, password: string, options?: ILdapOptions): Promise<Maybe<T>> => {
    const log = applyFunctionName('login', logger);
    const client = await getClient(config.ldap, logger, { url: config.ldap.serverUrl, timeout: config?.ldap.loginTimeout, connectTimeout: config.ldap.loginConnectionTimeout });
    if (isLeft(client)) {
      log.error('Could not get client', client.value);
      return client;
    }
    const ldapHelper = callUnbind(config.ldap, logger, client.value);

    const results = await bindAndSearch(config.ldap, logger, client.value, options);
    if (isLeft(results)) {
      await ldapHelper.unBind();
      return results;
    }

    if (results.value.length !== 1) {
      await ldapHelper.unBind();
      const noResultsError = new Error('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 525, v893');

      log.error(`No unique user to bind, found ${results.value.length} users`, noResultsError);
      return Left(noResultsError);
    }

    const { objectName, attributes } = results.value[0];
    const attrs = getAttributes(attributes);

    const isAllowed = hasUserAllowedGroup(config.groupsAllowList, attrs);
    if (isLeft(isAllowed)) {
      log.error(`User is not member of allowed groups using filter: ${options?.filter}`, isAllowed.value);
      await ldapHelper.unBind();
      return isAllowed;
    }

    const distinguishedName = getAttribute('distinguishedName', attrs);

    const bindUsername = getBindUsername(objectName, head(distinguishedName));

    if (isLeft(bindUsername)) {
      log.error('Failed to get bind username', bindUsername.value);
      await ldapHelper.unBind();
      return bindUsername;
    }

    const dnBindResult = await bind(config.ldap, logger, client.value, bindUsername.value, password);
    if (isLeft(dnBindResult)) {
      log.error('could not bind', dnBindResult.value);
      await ldapHelper.unBind();
      return dnBindResult;
    }

    await ldapHelper.unBind();

    log.debug(`login successful filter: ${options?.filter}`);
    const userAttributes = getUserAttributes(attrs, options);

    return Right(userAttributes as T);
  },
  search: async (logger: ILoggerWithTraceId, options): Promise<any> => {
    const log = applyFunctionName('search', logger);
    const client = await getClient(config.ldap, logger, { url: config.ldap.serverUrl, timeout: config.ldap.searchTimeout, connectTimeout: config.ldap.searchConnectionTimeout });
    if (isLeft(client)) {
      log.error('LDAP search failed. Cannot get LDAP client', client.value);
      return client;
    }

    const ldapHelper = callUnbind(config.ldap, logger, client.value);

    const results = await bindAndSearch(config.ldap, logger, client.value, optionsWithPageLimit(config.ldap, options));
    if (isLeft(results)) {
      log.error('LDAP search failed', results.value);
      await ldapHelper.unBind();
      return results;
    }

    await ldapHelper.unBind();

    if (results.value.length === 0) {
      log.debug('LDAP search succeeded. Found 0 results');
      return Right([]);
    }

    log.debug(`LDAP search succeeded. Found ${results.value.length} results using filter ${options.filter}`);
    return Right(searchResult(results.value));
  },
});

export default sdk;
