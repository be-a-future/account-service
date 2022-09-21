import { isRight, Left, Maybe, Right } from 'fputils';
import { Server } from 'ldapjs';
import activeDirectoryServer from './activeDirectoryServer';
import { IServerConfig } from './interfaces';
import { serverConfigMock } from './mocks';

const noConnections = (server: Server): Promise<Maybe<undefined>> =>
  new Promise((resolve) => {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    server.getConnections((error, connection) => {
      if (error) {
        return resolve(Left(error));
      }
      if (connection) {
        return resolve(Left(new Error(`There is ${connection} open connections.`)));
      }

      return resolve(Right(undefined));
    });
  });

const closeServer = async (server: Server): Promise<void> =>
  new Promise(async (resolve, reject) => {
    const connections = await noConnections(server);
    if (isRight(connections)) {
      return server.close(resolve);
    }
    return reject(new Error(`Unable to close server: ${connections.value.message}`));
  });

export const serverMock = (config: IServerConfig = serverConfigMock): Promise<{ close: () => Promise<void> }> =>
  new Promise((resolve) => {
    const server = activeDirectoryServer(config);

    server.listen(config.port, () => {
      resolve({
        close: () => closeServer(server),
      });
    });
  });
