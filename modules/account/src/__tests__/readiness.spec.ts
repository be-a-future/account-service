import { applyTraceIdAndCorrelationId, loggerMocked } from '@bafx/logger';
import { Left, Right } from '@bafx/utils';
import { Client } from 'ldapjs';
import { config } from '../../test/helpers';
import * as methods from '../ldap/methods';
import { isLdapReady } from '../readiness';

const logger = applyTraceIdAndCorrelationId('trace', 'correlation', loggerMocked);
const client = {} as Client;

afterEach(() => jest.restoreAllMocks());

describe('LDAP readiness', () => {
  it('checks service credentials and unbinds the client', async () => {
    jest.spyOn(methods, 'getClient').mockResolvedValue(Right(client));
    const bind = jest.spyOn(methods, 'bind').mockResolvedValue(Right(undefined));
    const unbind = jest.spyOn(methods, 'unbind').mockResolvedValue(Right(undefined));
    expect(await isLdapReady(config, logger)).toBe(true);
    expect(bind).toHaveBeenCalledWith(config.ldap, logger, client, config.ldap.bindDN, config.ldap.bindPassword);
    expect(unbind).toHaveBeenCalledTimes(1);
  });

  it('reports an unavailable server without trying to unbind a missing client', async () => {
    jest.spyOn(methods, 'getClient').mockResolvedValue(Left(new Error('unavailable')));
    const unbind = jest.spyOn(methods, 'unbind');
    expect(await isLdapReady(config, logger)).toBe(false);
    expect(unbind).not.toHaveBeenCalled();
  });

  it('unbinds after rejected service credentials', async () => {
    jest.spyOn(methods, 'getClient').mockResolvedValue(Right(client));
    jest.spyOn(methods, 'bind').mockResolvedValue(Left(new Error('invalid credentials')));
    const unbind = jest.spyOn(methods, 'unbind').mockResolvedValue(Right(undefined));
    expect(await isLdapReady(config, logger)).toBe(false);
    expect(unbind).toHaveBeenCalledTimes(1);
  });

  it('unbinds when the service bind unexpectedly throws', async () => {
    jest.spyOn(methods, 'getClient').mockResolvedValue(Right(client));
    const error = new Error('unexpected bind failure');
    jest.spyOn(methods, 'bind').mockRejectedValue(error);
    const unbind = jest.spyOn(methods, 'unbind').mockResolvedValue(Right(undefined));
    await expect(isLdapReady(config, logger)).rejects.toThrow(error);
    expect(unbind).toHaveBeenCalledTimes(1);
  });
});
