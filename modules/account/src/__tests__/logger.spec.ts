import { applyOperationName, loggerMocked } from '@bafx/logger';
import { getRequestLogger } from '../logger';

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
