import { ILoggerWithTraceIdAndCorrelationId } from '@bafx/logger';
import { Maybe } from '@bafx/utils';
import { Attributes, ILdapOptions } from '../interfaces';

export interface ILdapSDK {
  login: <T extends { [key: string]: string[] }>(logger: ILoggerWithTraceIdAndCorrelationId, password: string, options?: ILdapOptions) => Promise<Maybe<T>>;
  search: (logger: ILoggerWithTraceIdAndCorrelationId, options: ILdapOptions) => Promise<Maybe<Attributes[]>>;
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
