import { ILoggerWithTraceIdAndCorrelationId } from '@bafx/logger';
import { isLeft, isRight } from '@bafx/utils';
import { IConfig } from './interfaces';
import { bind, getClient, unbind } from './ldap/methods';

export const isLdapReady = async (config: IConfig, logger: ILoggerWithTraceIdAndCorrelationId, signal?: AbortSignal): Promise<boolean> => {
  const client = await getClient(
    config.ldap,
    logger,
    {
      url: config.ldap.serverUrl,
      timeout: config.ldap.searchTimeout ?? 1000,
      connectTimeout: config.ldap.searchConnectionTimeout ?? 1000,
    },
    signal,
  );
  if (isLeft(client)) return false;

  const aborted = () => client.value.destroy();
  signal?.addEventListener('abort', aborted, { once: true });
  try {
    if (signal?.aborted) {
      aborted();
      return false;
    }
    return isRight(await bind(config.ldap, logger, client.value, config.ldap.bindDN, config.ldap.bindPassword));
  } finally {
    try {
      await unbind(config.ldap, logger, client.value);
    } finally {
      signal?.removeEventListener('abort', aborted);
    }
  }
};
