import { Maybe } from '@bafx/utils';
import { ILoggerWithTraceId } from '@falsy/logger';
import { ILdapOptions } from '../interfaces';

export interface ILdapSDK {
  login: <T extends { [key: string]: string[] }>(logger: ILoggerWithTraceId, password: string, options?: ILdapOptions) => Promise<Maybe<T>>;
  search: <T>(logger: ILoggerWithTraceId, options: ILdapOptions) => Promise<Maybe<T[]>>;
}

export interface ILdapSDKConfig {
  serverUrl: string | string[];
  bindDN: string;
  suffix: string;
  usersBaseDN: string;
  bindPassword: string;
  searchTimeout?: number;
  searchConnectionTimeout?: number;
  searchPageSize?: number;
  loginTimeout?: number;
  loginConnectionTimeout?: number;
}
