import { ILogger } from '@falsy/logger';

interface ILdapUserAccount {
  username: string;
  givenName: string;
  sn: string;
  displayName?: string;
  mail?: string;
  telephoneNumber?: string;
  memberOf: string | string[];
  userPrincipalName: string;
  distinguishedName?: string;
  passwordExpired?: boolean;
  accountDisabled?: boolean;
  accountExpired?: boolean;
  accountLocked?: boolean;
  logonHours?: boolean;
  logonWorkstation?: boolean;
  pwdReset?: boolean;
}

export interface IUser extends ILdapUserAccount {
  password: string;
}

export interface IServerConfig {
  port: number;
  usersConfigFile?: string;
  ldapUsers?: string;
  bindDN: string;
  suffix: string;
  logger: ILogger;
  usersBaseDN: string;
  bindPassword: string;
}
