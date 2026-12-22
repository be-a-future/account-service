import { applyTraceIdAndCorrelationId, loggerMocked } from '@bafx/logger';
import { Left } from '@bafx/utils';
import net, { Socket } from 'net';
import { close, listen } from '../../../test/ldapSockets';
import { getClient } from '../methods';
import { clientMockSettings } from './mocks';

const logger = applyTraceIdAndCorrelationId('trace', 'correlation', loggerMocked);

afterEach(() => jest.restoreAllMocks());

it('closes a TCP socket when aborted before ldapjs attaches it to the client', async () => {
  const server = net.createServer();
  const url = await listen(server);
  const accepted = new Promise<Socket>((resolve) => server.once('connection', resolve));
  const controller = new AbortController();
  const originalConnect = net.connect;
  jest.spyOn(net, 'connect').mockImplementation(() => {
    const socket = originalConnect({ host: '127.0.0.1', port: Number(new URL(url).port) });
    // Force the ordering that depends on OS scheduling in the readiness test.
    socket.prependOnceListener('connect', () => controller.abort());
    return socket;
  });
  const pending = getClient(clientMockSettings, logger, { url, connectTimeout: 1000 }, controller.signal);
  const socket = await accepted;
  socket.on('error', () => undefined);
  socket.resume();
  try {
    const closed = socket.destroyed
      ? Promise.resolve()
      : new Promise<void>((resolve, reject) => {
          const deadline = setTimeout(() => reject(new Error('Cancelled connection left its TCP socket open')), 3000);
          socket.once('close', () => {
            clearTimeout(deadline);
            resolve();
          });
        });
    const [result] = await Promise.all([pending, closed]);
    expect(result).toEqual(Left(new Error('LDAP connection aborted')));
    expect(socket.destroyed).toBe(true);
  } finally {
    socket.destroy();
    await close(server);
  }
});
