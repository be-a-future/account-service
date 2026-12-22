import { AddressInfo, createServer, Server } from 'net';

export const listen = async (server: Server): Promise<string> => {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve();
    });
  });
  return `ldap://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

export const close = (server: Server): Promise<void> => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));

export const unavailableLdapUrl = async (): Promise<string> => {
  const server = createServer();
  const url = await listen(server);
  await close(server);
  return url;
};
