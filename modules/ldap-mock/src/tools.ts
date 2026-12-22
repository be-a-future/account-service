import { Either, either, isLeft, Left, Maybe, Optional, Right } from 'fputils';
import fs from 'fs';
import { InsufficientAccessRightsError, NoSuchObjectError } from 'ldapjs';
import { applyOperationName, ILogger, ILoggerWithTraceIdAndCorrelationId } from '@bafx/logger';
import { IServerConfig, IUser } from './interfaces';

type Config = {
  users?: IUser[];
  groups?: IGroup[];
};

type InputConfig = IUser[] | Config;

export const isUserConfig = (config: InputConfig): config is IUser[] => Array.isArray(config);

export interface IGroup {
  name: string;
  children?: IGroup[];
}

export interface IGroupResult {
  name: string;
  memberOf?: string;
}

type Attribute = 'userprincipalname' | 'samaccountname';
type BindDN = { equals: (value: string) => boolean };

type DNType = 'DC=' | 'CN=' | 'OU=';

const dnTypes: DNType[] = ['DC=', 'CN=', 'OU='];

export const notEmpty = <TValue>(value: TValue | null | undefined): value is TValue => value !== null && value !== undefined;

export const parseJson = (content?: string): Maybe<InputConfig> => {
  try {
    return content && Right(JSON.parse(content.trim()));
  } catch (e) {
    return Left(e);
  }
};

/**
 * Check type of configuration and get in correct format
 * @param config
 */
const checkConfiguration = (config: InputConfig): Config => {
  if (isUserConfig(config)) {
    return { users: config };
  } else {
    return config;
  }
};

/**
 * Get parsed JSON users and groups configuration based on ENV
 * @param ldapUsers
 * @param usersConfigFile
 */
const parseConfig = ({ ldapUsers, usersConfigFile }: IServerConfig): Maybe<InputConfig> => {
  if (usersConfigFile) {
    return parseJson(fs.readFileSync(usersConfigFile, { encoding: 'utf8' }));
  }

  if (ldapUsers) {
    return parseJson(ldapUsers);
  }

  return Left(new Error('No user config specified, using default values with no user and group'));
};

/**
 * Get users and groups configuration from process.env.variable values
 * @param config
 */
export const getUsersAndGroups = (config: IServerConfig): Config =>
  either(
    (error) => {
      applyOperationName('getUsersAndGroups', config.logger).info(`Failed to get users and groups from config file. Error: ${error.message}`);
      return {};
    },
    checkConfiguration,
    parseConfig(config),
  );

export const getGroupsFromConfig = (groups: IGroup[] = []): IGroupResult[] =>
  groups.reduce((acc, curr) => {
    if (curr.children) {
      const children = getGroupsFromConfig(curr.children).map((child) => ({ name: child.name, memberOf: child.memberOf || curr.name }));

      return [...acc, { name: curr.name }, ...children];
    }

    return [...acc, { name: curr.name }];
  }, []);

const getGroupFromFilter = (groupFilter: string): string =>
  groupFilter
    .split('(')
    .find((value) => value.toLowerCase().startsWith('cn='))
    .split(')')[0];

export const parseGroupName = (groupName: string): string => {
  if (groupName.toLowerCase().startsWith('cn=')) {
    return groupName.split(',')[0];
  }
  return groupName;
};

const matchGroup =
  (groupName: string) =>
  (group: IGroupResult): boolean =>
    parseGroupName(group.name).toLowerCase() === groupName.toLowerCase();

export const findGroup = (groupName: string, groups?: IGroup[]): Optional<IGroupResult> => getGroupsFromConfig(groups).find(matchGroup(groupName));

export const getGroup = (logger: ILogger, searchFilter: string, groups?: IGroup[]): Either<NoSuchObjectError, IGroupResult> => {
  const group = getGroupFromFilter(searchFilter);
  applyOperationName('getGroup', logger).info(`group search for group: "${group}"`);

  const groupSearch = findGroup(group, groups);
  if (!groupSearch) {
    applyOperationName('getGroup', logger).error(`Group: "${group}" not found`, new NoSuchObjectError() as Error);
    return Left(new NoSuchObjectError());
  }

  applyOperationName('getGroup', logger).info(`Group ${groupSearch.name} successfully found`);
  return Right(groupSearch);
};

export const canUserLogin = (user: IUser): Either<string, null> => {
  switch (true) {
    case user['ms-DS-User-Password-Expired']:
      return Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 532, v893');
    case user.logonHours:
      return Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 530, v893');
    case user.logonWorkstation:
      return Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 531, v893');
    case user.passwordExpired:
      return Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 532, v893');
    case user.accountDisabled:
      return Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 533, v893');
    case user.accountExpired:
      return Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 701, v893');
    case user.pwdReset:
      return Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 773, v893');
    case user.accountLocked:
      return Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 775, v893');
    default:
      return Right(null);
  }
};

const lower = (dnBit: string, type: DNType) => dnBit.replace(type, type.toLowerCase());

const lowerDnBit = (dnBit: string) => {
  const bit = dnBit.trim();
  return dnTypes.map((type: DNType) => (bit.startsWith(type) ? lower(bit, type) : undefined)).join('');
};

export const lowercaseDn = (suffix: string) => suffix.split(',').map(lowerDnBit).join(', ');

const bindUser = (binddn: BindDN, ADArgs: IServerConfig, logger: ILoggerWithTraceIdAndCorrelationId, users?: IUser[]): Either<InsufficientAccessRightsError, void> => {
  if (binddn.equals(ADArgs.bindDN)) {
    applyOperationName('bindUser', logger).info(`Successfully bound from server config as ${ADArgs.bindDN}`);
    return Right(undefined);
  }

  const boundUser = users?.find((user) => user.distinguishedName && binddn.equals(user.distinguishedName));
  if (boundUser) {
    applyOperationName('bindUser', logger).info(`Successfully bound from users config as ${boundUser.distinguishedName}`);
    return Right(undefined);
  }

  const error = new NoSuchObjectError('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 525, v893');
  applyOperationName('bindUser', logger).error(`Failed to bind user, attempted: ${binddn.toString()}`, error as Error);
  return Left(error);
};

export const authorize = (config: IServerConfig, logger: ILoggerWithTraceIdAndCorrelationId) => (req: any, _: any, next: any) => {
  const bindDN = req.connection.ldap.bindDN;

  const boundUser = bindUser(bindDN, config, logger, getUsersAndGroups(config)?.users);
  if (isLeft(boundUser)) {
    return next(boundUser.value);
  }

  return next();
};

const getAttribute = (filter: string): Attribute => {
  if (filter.includes('@')) {
    return 'userprincipalname';
  }
  return 'samaccountname';
};

export const getUsername = (filter: string): Optional<string> => {
  const attribute = getAttribute(filter);
  const f = filter.split('(').find((s: string) => s.startsWith(attribute));
  if (!f) return;
  const r = f.split(')')[0];
  if (!r) return;

  const result = r.split('=')[1];

  if (attribute === 'userprincipalname') {
    return result.split('@')[0];
  }
  return result;
};

export const findUsers = (username: string, users?: IUser[]): IUser[] => users?.filter((u) => new RegExp(`^${username.replace(/\*/g, '.*')}$`).test(u.username)) || [];
