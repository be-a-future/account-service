import { applyOperationName, ILoggerWithTraceIdAndCorrelationId } from '@bafx/logger';
import { head, isLeft, Left, Maybe, Nullable, Optional, Right } from '@bafx/utils';
import { Attributes, IConfig, ILdapOptions } from '../interfaces';
import { hasUserAllowedGroup } from './allowGroups';
import { ILdapSDK } from './interfaces';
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

const sdk = (config: IConfig): ILdapSDK => ({
  login: async <T extends { [key: string]: string[] }>(logger: ILoggerWithTraceIdAndCorrelationId, password: string, options?: ILdapOptions): Promise<Maybe<T>> => {
    const log = applyOperationName('login', logger);
    if (!password) {
      return Left(new Error('Login password must not be empty'));
    }
    if (!options?.filter.trim()) {
      return Left(new Error('Login LDAP filter must not be empty'));
    }
    const searchOptions: ILdapOptions = {
      ...options,
      attributes: options.attributes?.length ? Array.from(new Set([...options.attributes, 'distinguishedName', ...(config.groupsAllowList ? ['memberOf'] : [])])) : undefined,
    };
    const client = await getClient(config.ldap, logger, {
      url: config.ldap.serverUrl,
      timeout: config?.ldap.loginTimeout,
      connectTimeout: config.ldap.loginConnectionTimeout,
    });
    if (isLeft(client)) {
      log.error('Could not get client', client.value);
      return client;
    }
    try {
      const results = await bindAndSearch(config.ldap, logger, client.value, searchOptions);
      if (isLeft(results)) {
        return results;
      }

      if (results.value.length !== 1) {
        const noResultsError = new Error('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 525, v893');

        log.error(`No unique user to bind, found ${results.value.length} users`, noResultsError);
        return Left(noResultsError);
      }

      const { objectName, attributes } = results.value[0];
      const attrs = getAttributes(attributes);

      const isAllowed = hasUserAllowedGroup(config.groupsAllowList, attrs);
      if (isLeft(isAllowed)) {
        log.error(`User is not member of allowed groups using filter: ${options?.filter}`, isAllowed.value);
        return isAllowed;
      }

      const distinguishedName = getAttribute('distinguishedName', attrs);

      const bindUsername = getBindUsername(objectName, head(distinguishedName));

      if (isLeft(bindUsername)) {
        log.error('Failed to get bind username', bindUsername.value);
        return bindUsername;
      }

      const dnBindResult = await bind(config.ldap, logger, client.value, bindUsername.value, password);
      if (isLeft(dnBindResult)) {
        log.error('could not bind', dnBindResult.value);
        return dnBindResult;
      }

      log.debug(`login successful`);
      const userAttributes = getUserAttributes(attrs, options);

      return Right(userAttributes as T);
    } finally {
      await unbind(config.ldap, logger, client.value);
    }
  },
  search: async (logger: ILoggerWithTraceIdAndCorrelationId, options: ILdapOptions): Promise<Maybe<Attributes[]>> => {
    const log = applyOperationName('search', logger);
    const client = await getClient(config.ldap, logger, {
      url: config.ldap.serverUrl,
      timeout: config.ldap.searchTimeout,
      connectTimeout: config.ldap.searchConnectionTimeout,
    });
    if (isLeft(client)) {
      log.error('LDAP search failed. Cannot get LDAP client', client.value);
      return client;
    }

    try {
      const results = await bindAndSearch(config.ldap, logger, client.value, optionsWithPageLimit(config.ldap, options));
      if (isLeft(results)) {
        log.error('LDAP search failed', results.value);
        return results;
      }

      if (results.value.length === 0) {
        log.debug('LDAP search succeeded. Found 0 results');
        return Right([]);
      }

      log.debug(`LDAP search succeeded. Found ${results.value.length} results`);
      return Right(searchResult(results.value));
    } finally {
      await unbind(config.ldap, logger, client.value);
    }
  },
});

export default sdk;
