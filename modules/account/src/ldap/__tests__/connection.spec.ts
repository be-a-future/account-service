import { applyTraceIdAndCorrelationId, loggerMocked } from '@bafx/logger';
import { Left, Right } from '@bafx/utils';
import { EventEmitter } from 'events';
import ldap, { Client } from 'ldapjs';
import { getClient } from '../methods';
import { clientMockSettings } from './mocks';

const logger = applyTraceIdAndCorrelationId('trace-id', 'correlation-id', loggerMocked);

const mockClient = () => Object.assign(new EventEmitter(), { destroy: jest.fn(), unbind: jest.fn() });

afterEach(() => jest.restoreAllMocks());

describe('LDAP connection cleanup', () => {
  it('destroys a client on error and preserves the error', async () => {
    const client = mockClient();
    jest.spyOn(ldap, 'createClient').mockReturnValue(client as unknown as Client);
    const pending = getClient(clientMockSettings, logger, {
      url: 'ldap://first',
    });
    const error = new Error('connection failed');
    client.emit('error', error);
    client.emit('error', error);
    client.emit('connect');
    expect(await pending).toEqual(Left(error));
    expect(client.destroy).toHaveBeenCalledTimes(1);
    expect(client.unbind).not.toHaveBeenCalled();
  });

  it('destroys a client on timeout and preserves the error', async () => {
    const client = mockClient();
    jest.spyOn(ldap, 'createClient').mockReturnValue(client as unknown as Client);
    const pending = getClient(clientMockSettings, logger, {
      url: 'ldap://first',
    });
    const error = new Error('connection failed');
    client.emit('timeout', error);
    client.emit('error', error);
    client.emit('connect');
    expect(await pending).toEqual(Left(error));
    expect(client.destroy).toHaveBeenCalledTimes(1);
    expect(client.unbind).not.toHaveBeenCalled();
  });

  it('destroys a client on connectTimeout and preserves the error', async () => {
    const client = mockClient();
    jest.spyOn(ldap, 'createClient').mockReturnValue(client as unknown as Client);
    const pending = getClient(clientMockSettings, logger, {
      url: 'ldap://first',
    });
    const error = new Error('connection failed');
    client.emit('connectTimeout', error);
    client.emit('error', error);
    client.emit('connect');
    expect(await pending).toEqual(Left(error));
    expect(client.destroy).toHaveBeenCalledTimes(1);
    expect(client.unbind).not.toHaveBeenCalled();
  });

  it('closes the failed error attempt before connecting to the next URL', async () => {
    const first = mockClient();
    const second = mockClient();
    const create = jest
      .spyOn(ldap, 'createClient')
      .mockReturnValueOnce(first as unknown as Client)
      .mockImplementationOnce(() => {
        expect(first.destroy).toHaveBeenCalledTimes(1);
        return second as unknown as Client;
      });
    const pending = getClient(clientMockSettings, logger, {
      url: ['ldap://first', 'ldap://second'],
      connectTimeout: 100,
    });
    first.emit('error', new Error('unavailable'));
    await new Promise((resolve) => setImmediate(resolve));
    second.emit('connect');
    expect(await pending).toEqual(Right(second));
    expect(create.mock.calls.map(([options]) => options?.url)).toEqual(['ldap://first', 'ldap://second']);
    expect(second.destroy).not.toHaveBeenCalled();
  });

  it('closes the failed timeout attempt before connecting to the next URL', async () => {
    const first = mockClient();
    const second = mockClient();
    const create = jest
      .spyOn(ldap, 'createClient')
      .mockReturnValueOnce(first as unknown as Client)
      .mockImplementationOnce(() => {
        expect(first.destroy).toHaveBeenCalledTimes(1);
        return second as unknown as Client;
      });
    const pending = getClient(clientMockSettings, logger, {
      url: ['ldap://first', 'ldap://second'],
      connectTimeout: 100,
    });
    first.emit('timeout', new Error('unavailable'));
    await new Promise((resolve) => setImmediate(resolve));
    second.emit('connect');
    expect(await pending).toEqual(Right(second));
    expect(create.mock.calls.map(([options]) => options?.url)).toEqual(['ldap://first', 'ldap://second']);
    expect(second.destroy).not.toHaveBeenCalled();
  });

  it('closes the failed connectTimeout attempt before connecting to the next URL', async () => {
    const first = mockClient();
    const second = mockClient();
    const create = jest
      .spyOn(ldap, 'createClient')
      .mockReturnValueOnce(first as unknown as Client)
      .mockImplementationOnce(() => {
        expect(first.destroy).toHaveBeenCalledTimes(1);
        return second as unknown as Client;
      });
    const pending = getClient(clientMockSettings, logger, {
      url: ['ldap://first', 'ldap://second'],
      connectTimeout: 100,
    });
    first.emit('connectTimeout', new Error('unavailable'));
    await new Promise((resolve) => setImmediate(resolve));
    second.emit('connect');
    expect(await pending).toEqual(Right(second));
    expect(create.mock.calls.map(([options]) => options?.url)).toEqual(['ldap://first', 'ldap://second']);
    expect(second.destroy).not.toHaveBeenCalled();
  });

  it('destroys every failed client when all servers fail', async () => {
    const clients = [mockClient(), mockClient()];
    jest
      .spyOn(ldap, 'createClient')
      .mockReturnValueOnce(clients[0] as unknown as Client)
      .mockReturnValueOnce(clients[1] as unknown as Client);
    const pending = getClient(clientMockSettings, logger, {
      url: ['ldap://first', 'ldap://second'],
    });
    clients[0].emit('error', new Error('refused'));
    await new Promise((resolve) => setImmediate(resolve));
    clients[1].emit('connectTimeout', new Error('timed out'));
    expect(await pending).toEqual(Left(new Error('No ldap client was available')));
    expect(clients[0].destroy).toHaveBeenCalledTimes(1);
    expect(clients[1].destroy).toHaveBeenCalledTimes(1);
  });

  it('destroys a connected client once when an operation times out', async () => {
    const client = mockClient();
    jest.spyOn(ldap, 'createClient').mockReturnValue(client as unknown as Client);
    const pending = getClient(clientMockSettings, logger, { url: 'ldap://first' });
    client.emit('connect');
    expect(await pending).toEqual(Right(client));
    expect(client.destroy).not.toHaveBeenCalled();

    client.emit('timeout', new Error('request timeout'));
    client.emit('timeout', new Error('duplicate timeout'));
    client.emit('error', new Error('socket closed'));
    expect(client.destroy).toHaveBeenCalledTimes(1);
    expect(client.listenerCount('connect')).toBe(0);
  });

  it('does not destroy a failed client again on late timeout events', async () => {
    const client = mockClient();
    jest.spyOn(ldap, 'createClient').mockReturnValue(client as unknown as Client);
    const pending = getClient(clientMockSettings, logger, { url: 'ldap://first' });
    const error = new Error('connection timeout');
    client.emit('connectTimeout', error);
    client.emit('timeout', error);
    client.emit('connectTimeout', error);
    expect(await pending).toEqual(Left(error));
    expect(client.destroy).toHaveBeenCalledTimes(1);
    const socket = { destroy: jest.fn() };
    client.emit('connect', socket);
    expect(socket.destroy).toHaveBeenCalledTimes(1);
    expect(client.listenerCount('connect')).toBe(0);
  });

  it('returns an error without creating a client when the server list is empty', async () => {
    const create = jest.spyOn(ldap, 'createClient');
    expect(await getClient(clientMockSettings, logger, { url: [] })).toEqual(Left(new Error('No ldap client was available')));
    expect(create).not.toHaveBeenCalled();
  });

  it('does not allocate a client for an already aborted connection', async () => {
    const controller = new AbortController();
    controller.abort();
    const create = jest.spyOn(ldap, 'createClient');
    const result = await getClient(clientMockSettings, logger, { url: 'ldap://first' }, controller.signal);
    expect(result).toEqual(Left(new Error('LDAP connection aborted')));
    expect(create).not.toHaveBeenCalled();
  });

  it('destroys an aborted connection without trying a failover URL', async () => {
    const controller = new AbortController();
    const client = mockClient();
    const create = jest.spyOn(ldap, 'createClient').mockReturnValue(client as unknown as Client);
    const pending = getClient(clientMockSettings, logger, { url: ['ldap://first', 'ldap://second'] }, controller.signal);
    controller.abort();
    client.emit('connect');
    expect(await pending).toEqual(Left(new Error('LDAP connection aborted')));
    expect(create).toHaveBeenCalledTimes(1);
    expect(client.destroy).toHaveBeenCalledTimes(1);
  });

  it('closes a socket that connects after cancellation', async () => {
    const controller = new AbortController();
    const client = mockClient();
    jest.spyOn(ldap, 'createClient').mockReturnValue(client as unknown as Client);
    const pending = getClient(clientMockSettings, logger, { url: 'ldap://first' }, controller.signal);
    controller.abort();
    expect(await pending).toEqual(Left(new Error('LDAP connection aborted')));
    const socket = { destroy: jest.fn() };
    client.emit('connect', socket);
    expect(socket.destroy).toHaveBeenCalledTimes(1);
    expect(client.destroy).toHaveBeenCalledTimes(1);
  });
});
