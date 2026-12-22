import { applyTraceId, loggerMocked } from '@falsy/logger';
import { EventEmitter } from 'events';
import { Left, Right } from 'fputils';
import ldap, { Client } from 'ldapjs';
import { getClient } from '../methods';
import { clientMockSettings } from './mocks';

const logger = applyTraceId('trace-id', loggerMocked);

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
});
