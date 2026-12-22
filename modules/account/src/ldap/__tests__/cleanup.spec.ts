import { applyTraceIdAndCorrelationId, loggerMocked } from '@bafx/logger';
import { Left, Right } from '@bafx/utils';
import { Client, SearchEntry } from 'ldapjs';
import { config } from '../../../test/helpers';
import * as methods from '../methods';
import sdk from '../sdk';

const logger = applyTraceIdAndCorrelationId('trace-id', 'correlation-id', loggerMocked);
const client = {} as Client;

afterEach(() => jest.restoreAllMocks());

describe.each(['login', 'search'] as const)('%s cleanup', (operation) => {
  const run = () => (operation === 'login' ? sdk(config).login(logger, 'password', { filter: '(objectClass=*)' }) : sdk(config).search(logger, { filter: '(objectClass=*)' }));

  beforeEach(() => {
    jest.spyOn(methods, 'getClient').mockResolvedValue(Right(client));
    jest.spyOn(methods, 'unbind').mockResolvedValue(Right(undefined));
  });

  it('unbinds once on an early error', async () => {
    const result = Left(new Error('bind failed'));
    jest.spyOn(methods, 'bindAndSearch').mockResolvedValue(result);
    expect(await run()).toEqual(result);
    expect(methods.unbind).toHaveBeenCalledTimes(1);
    expect(methods.unbind).toHaveBeenCalledWith(config.ldap, logger, client);
  });

  it('unbinds once when an operation throws', async () => {
    const error = new Error('unexpected failure');
    jest.spyOn(methods, 'bindAndSearch').mockRejectedValue(error);
    await expect(run()).rejects.toThrow(error);
    expect(methods.unbind).toHaveBeenCalledTimes(1);
  });

  it('unbinds once after processing results', async () => {
    jest.spyOn(methods, 'bindAndSearch').mockResolvedValue(Right([]));
    await run();
    expect(methods.unbind).toHaveBeenCalledTimes(1);
  });

  it('unbinds if converting attributes throws', async () => {
    const error = new Error('invalid attributes');
    jest.spyOn(methods, 'bindAndSearch').mockResolvedValue(
      Right([
        {
          attributes: [
            {
              toString: () => {
                throw error;
              },
            },
          ],
        },
      ] as unknown as SearchEntry[]),
    );
    await expect(run()).rejects.toThrow(error);
    expect(methods.unbind).toHaveBeenCalledTimes(1);
  });

  it('does not unbind when acquiring a client fails', async () => {
    const result = Left(new Error('connection failed'));
    jest.spyOn(methods, 'getClient').mockResolvedValue(result);
    expect(await run()).toEqual(result);
    expect(methods.unbind).not.toHaveBeenCalled();
  });
});
