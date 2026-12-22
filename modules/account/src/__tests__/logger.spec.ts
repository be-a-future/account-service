import { applyOperationName, loggerMocked } from '@bafx/logger';
import { GraphQLResolveInfo } from 'graphql';
import { IContext } from '../interfaces';
import { getRequestLogger, withLogger } from '../logger';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const request = (headers: Record<string, string> = {}) => ({ get: jest.fn().mockImplementation((name: string) => headers[name]) });

afterEach(() => jest.restoreAllMocks());

describe('request log identifiers', () => {
  it('carries provided trace and correlation IDs into operation logs and error data', () => {
    const output = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const logger = getRequestLogger(loggerMocked, request({ 'X-Trace-Id': 'upstream-trace', 'X-Correlation-Id': 'upstream-correlation' }));
    const error = new Error('LDAP connection failed');
    applyOperationName('login', logger).error('LDAP unavailable', error);
    expect(output).toHaveBeenCalledWith({
      level: 'error',
      traceId: 'upstream-trace',
      correlationId: 'upstream-correlation',
      operationName: 'login',
      eventName: 'LDAP unavailable',
      data: error,
    });
  });

  it('generates distinct identifiers for requests without headers', () => {
    const first = getRequestLogger(loggerMocked, request());
    const second = getRequestLogger(loggerMocked, request());
    expect(first.traceId).toMatch(uuid);
    expect(first.correlationId).toMatch(uuid);
    expect(first.traceId).not.toBe(first.correlationId);
    expect(second.traceId).not.toBe(first.traceId);
    expect(second.correlationId).not.toBe(first.correlationId);
  });

  it('preserves the trace ID while generating a missing correlation ID', () => {
    const logger = getRequestLogger(loggerMocked, request({ 'X-Trace-Id': 'existing-trace' }));
    expect(logger.traceId).toBe('existing-trace');
    expect(logger.correlationId).toMatch(uuid);
  });

  it('preserves the correlation ID while replacing an empty trace header', () => {
    const logger = getRequestLogger(loggerMocked, request({ 'X-Trace-Id': '', 'X-Correlation-Id': 'existing-correlation' }));
    expect(logger.traceId).toMatch(uuid);
    expect(logger.correlationId).toBe('existing-correlation');
  });
});

describe('resolver logger wrapper', () => {
  const context = {
    loggerWithTraceId: getRequestLogger(loggerMocked, request({ 'X-Trace-Id': 'resolver-trace', 'X-Correlation-Id': 'resolver-correlation' })),
  } as IContext;
  const info = {} as GraphQLResolveInfo;

  it('scopes logs while preserving resolver arguments and shared token updates', () => {
    const output = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const token = { token: 'refresh-token', expiresIn: 'expiry' };
    const root = { username: 'user' };
    const args = { expiresIn: '1d' };
    const resolver = withLogger('accessToken', (actualRoot: typeof root, actualArgs: typeof args, actualContext, logger, actualInfo) => {
      expect(actualRoot).toBe(root);
      expect(actualArgs).toBe(args);
      expect(actualContext).toBe(context);
      expect(actualInfo).toBe(info);
      actualContext.refreshToken = token;
      logger.info('Token created');
      return token;
    });
    expect(resolver(root, args, context, info)).toBe(token);
    expect(context.refreshToken).toBe(token);
    expect(output).toHaveBeenCalledWith(
      expect.objectContaining({ traceId: 'resolver-trace', correlationId: 'resolver-correlation', operationName: 'accessToken', eventName: 'Token created' }),
    );
  });

  it('returns asynchronous resolver results without changing the promise', async () => {
    const result = Promise.resolve('resolved');
    const resolver = withLogger('asyncResolver', () => result);
    expect(resolver(undefined, undefined, context, info)).toBe(result);
    await expect(result).resolves.toBe('resolved');
  });

  it('propagates resolver errors', () => {
    const error = new Error('Token creation failed');
    const resolver = withLogger('failingResolver', () => {
      throw error;
    });
    expect(() => resolver(undefined, undefined, context, info)).toThrow(error);
  });
});
