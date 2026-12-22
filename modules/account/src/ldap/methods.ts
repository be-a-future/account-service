import { applyOperationName, ILoggerWithTraceIdAndCorrelationId } from '@bafx/logger';
import { Either, find, isLeft, isRight, Left, map, Maybe, propEq, Right, toArray } from '@bafx/utils';
import ldap, { Attribute, AttributeJson, Client, ClientOptions, SearchEntry, SearchOptions } from 'ldapjs';
import { Socket } from 'net';
import { ILdapOptions } from '../interfaces';
import { ILdapSDKConfig } from './interfaces';

const connect = async (config: ILdapSDKConfig, logger: ILoggerWithTraceIdAndCorrelationId, options: ClientOptions, signal?: AbortSignal): Promise<Either<Error, Client>> => {
  const log = applyOperationName('connect', logger);
  if (signal?.aborted) return Left(new Error('LDAP connection aborted'));
  return new Promise((resolve) => {
    log.debug(`Trying to create client with url: ${options.url}`);
    const client = ldap.createClient(options);

    const removeConnectionListeners = () => {
      client.removeListener('connect', connected);
      client.removeListener('timeout', failed);
      client.removeListener('connectTimeout', failed);
      client.removeListener('error', failed);
      signal?.removeEventListener('abort', aborted);
    };

    const failed = (error: Error) => {
      removeConnectionListeners();
      // ldapjs can finish TCP setup after destroy(), before it owns the socket.
      client.once('connect', (socket?: Socket) => socket?.destroy());
      client.destroy();
      resolve(Left(error));
    };

    const aborted = () => failed(new Error('LDAP connection aborted'));

    const connected = () => {
      removeConnectionListeners();
      log.debug(`ldap connected on url: ${options.url}`);
      client.once('timeout', () => client.destroy());
      resolve(Right(client));
    };

    // Keep logging late socket errors after connection ownership passes to the SDK.
    client.on('error', (error) => {
      if (error.code !== 'ECONNRESET') {
        log.error('ldap error', error);
      }
    });
    client.on('timeout', (error) => log.error('ldap timeout', error));
    client.on('connectTimeout', (error) => log.error('ldap connectTimeout', error));
    client.once('connect', connected);
    client.once('timeout', failed);
    client.once('connectTimeout', failed);
    client.once('error', failed);
    signal?.addEventListener('abort', aborted, { once: true });
    if (signal?.aborted) aborted();
  });
};

export const getClient = async (
  config: ILdapSDKConfig,
  logger: ILoggerWithTraceIdAndCorrelationId,
  options: ClientOptions,
  signal?: AbortSignal,
): Promise<Either<Error, Client>> => {
  if (!Array.isArray(options.url)) {
    return connect(config, logger, options, signal);
  }

  // Try ldap clients until one that works is available.
  for (const url of options.url) {
    const client = await connect(config, logger, { ...options, url }, signal);
    if (signal?.aborted) return client;
    if (isRight(client)) return client;
  }

  return Left(new Error('No ldap client was available'));
};

export const bind = (config: ILdapSDKConfig, logger: ILoggerWithTraceIdAndCorrelationId, client: Client, username: string, password: string): Promise<Either<Error, void>> =>
  new Promise((resolve) => {
    client.bind(username, password, (error) => {
      if (error) {
        applyOperationName('bind', logger).error('ldap bind', error);
        return resolve(Left(error));
      }
      resolve(Right(undefined));
    });
  });

export const unbind = (config: ILdapSDKConfig, logger: ILoggerWithTraceIdAndCorrelationId, client: Client): Promise<Maybe<void>> =>
  new Promise((resolve) => {
    const log = applyOperationName('unbind', logger);
    log.debug('ldap unbinding');

    client.unbind((error) => {
      if (error) {
        log.error('ldap unbind error', error);
        return resolve(Left(error));
      }
      log.debug('ldap unbinded');

      return resolve(Right(undefined));
    });
  });

export const search = (
  config: ILdapSDKConfig,
  logger: ILoggerWithTraceIdAndCorrelationId,
  client: Client,
  base: string,
  options: SearchOptions,
): Promise<Either<Error, SearchEntry[]>> =>
  new Promise((resolve) => {
    const log = applyOperationName('search', logger);

    try {
      client.search(base, options, (error, result) => {
        if (error) {
          log.error('ldap search', error);
          return resolve(Left(error));
        }

        const searchList: SearchEntry[] = [];

        result.on('searchEntry', (entry) => {
          searchList.push(entry);
        });

        result.on('page', () => {
          log.debug('LDAP page end on search results');
        });

        result.on('error', (err) => {
          // LDAP_NO_SUCH_OBJECT
          if (err.code === 32) {
            return resolve(Right([]));
          }
          log.error('ldap search error', err);
          return resolve(Left(err));
        });

        result.on('end', () => {
          log.debug(`ldap search end, base: ${base}, results: ${searchList.length}`);
          resolve(Right(searchList));
        });
      });
    } catch (error) {
      log.error(`ldap search catch error, base: ${base}`, error);
      return resolve(Left(error));
    }
  });

export const bindAndSearch = async (
  config: ILdapSDKConfig,
  logger: ILoggerWithTraceIdAndCorrelationId,
  client: Client,
  options: SearchOptions = {},
): Promise<Either<Error, SearchEntry[]>> => {
  const bindResult = await bind(config, logger, client, config.bindDN, config.bindPassword);
  if (isLeft(bindResult)) {
    applyOperationName('bindAndSearch', logger).error('ldapService', bindResult.value);
    return bindResult;
  }

  const results = await search(config, logger, client, config.suffix, options);
  if (isLeft(results)) {
    return Left(new Error(`Search error: ${results.value.message}`));
  }
  return results;
};

export const getAttributes = map<Attribute, AttributeJson>((raw) => JSON.parse(raw.toString()));

export const getAttribute = <T>(type: keyof T, attributes: AttributeJson[]): AttributeJson['vals'] => {
  const result = find(propEq('type', type), attributes);
  return result ? result.vals : [];
};

export const getUserAttributes = (ldapAttributes: AttributeJson[], options?: SearchOptions): { [key: string]: AttributeJson['vals'] } => {
  // when no attributes specified, return all attributes
  if (options && !options.attributes) {
    return ldapAttributes.reduce((acc, curr) => ({ ...acc, [curr.type]: curr.vals }), {});
  }

  return toArray(options?.attributes || []).reduce((acc, curr) => {
    const attribute = getAttribute(curr, ldapAttributes);
    if (attribute.length === 0) {
      return acc;
    }
    return { ...acc, [curr]: attribute };
  }, {});
};

export const searchResult = (entries: SearchEntry[]): Array<{ [key: string]: AttributeJson }> =>
  entries.map((r) =>
    getAttributes(r.attributes).reduce((acc, curr) => {
      if (!curr.vals) return acc;
      return { ...acc, [curr.type]: curr.vals };
    }, {}),
  );

export const optionsWithPageLimit = (config: ILdapSDKConfig, options: ILdapOptions): SearchOptions =>
  config?.searchPageSize ? { ...options, sizeLimit: config.searchPageSize, paged: true } : options;
