import { either, isLeft } from 'fputils';
import ldap, { InvalidCredentialsError } from 'ldapjs';
import { applyOperationName, applyTraceIdAndCorrelationId, generateTraceId } from '@bafx/logger';
import { IServerConfig } from './interfaces';
import { authorize, canUserLogin, findUsers, getGroup, getUsername, getUsersAndGroups, lowercaseDn } from './tools';

const activeDirectoryServer = (config: IServerConfig) => {
  const server = ldap.createServer();
  const logger = applyTraceIdAndCorrelationId(generateTraceId(), generateTraceId(), config.logger);

  server.bind(config.bindDN, (req: any, res: any, next: any) => {
    applyOperationName('activeDirectoryServer', logger).info(`BIND_DN bind for dn: ${req.dn.toString()}`);

    if (!req.dn.equals(config.bindDN) || req.credentials !== config.bindPassword) {
      const error = new ldap.InvalidCredentialsError('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 52e, v893')
      applyOperationName('activeDirectoryServer', logger).error(`Invalid credentials: ${req.credentials}`, error as Error);
      return next(error);
    }

    res.end();
    return next();
  });

  server.bind(config.suffix, (req: any, res: any, next: any) => {
    const dn = req.dn.toString();
    applyOperationName('bind', logger).debug(`SUFFIX bind for dn: ${dn}`);

    const user = getUsersAndGroups(config)?.users.find((u) => {
      const x = `cn=${u.givenName} ${u.sn}, ${lowercaseDn(config.usersBaseDN)}`;
      return dn === x && u.password === req.credentials;
    });

    if (!user) {
      const error = new Error('80090308: LdapErr: DSID-0C09044E, comment: AcceptSecurityContext error, data 52e, v2580');
      applyOperationName('bind', logger).error(`Failed to bind user with dn: ${dn}`, error);
      return next(new InvalidCredentialsError(error.message));
    }

    return either(
      (err) => {
        const error = new Error(err);
        applyOperationName('bind', logger).error(`User ${user.username} is disabled`, error);
        return next(new InvalidCredentialsError(error.message));
      },
      () => {
        applyOperationName('bind', logger).info(`Bind of user ${user.username} succeeded`);
        res.end();
        return next();
      },
      canUserLogin(user),
    );
  });

  server.search(config.suffix, authorize(config, logger), (req: any, res: any, next: any) => {
    const dn = req.dn.toString();
    const searchFilter = req.filter.toString();

    const userConfig = getUsersAndGroups(config);

    if (searchFilter.toLowerCase().includes('objectcategory=group')) {
      const group = getGroup(config.logger, searchFilter, userConfig?.groups);
      if (isLeft(group)) {
        return next(group.value);
      }

      res.controls.push(
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        new ldap.PagedResultsControl({
          value: {
            size: 1,
            cookie: Buffer.from(''),
          },
        }),
      );

      res.send({
        dn,
        attributes: group.value,
      });

      return res.end();
    }

    // todo: dont always want to search by username
    const username = getUsername(req.filter.toString());
    applyOperationName('search', logger).info(`search for username: ${username}`);

    const searchedUsers = findUsers(username, userConfig?.users);

    if (searchedUsers.length === 0) {
      applyOperationName('search', logger).info(`no search result for username: ${username}`);
      return next(new ldap.NoSuchObjectError(`80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 525, v893`));
    }

    res.controls.push(
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore
      new ldap.PagedResultsControl({
        value: {
          size: searchedUsers.length,
          cookie: Buffer.from(''),
        },
      }),
    );

    applyOperationName('search', logger).info(`LDAP search succeeded using filter: ${searchFilter}`);
    searchedUsers.forEach((user) => {
      applyOperationName('search', logger).info(`Search success for user ${user.username}`);
      res.send({
        dn,
        attributes: {
          ...user,
          distinguishedName: `CN=${user.givenName} ${user.sn},${config.usersBaseDN}`,
        },
      });
    });

    res.end();
  });
  return server;
};

export default activeDirectoryServer;
