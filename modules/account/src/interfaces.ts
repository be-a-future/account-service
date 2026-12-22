import { IConfig as ILoggerConfig, ILoggerWithTraceIdAndCorrelationId } from '@bafx/logger';
import { Maybe } from '@bafx/utils';
import express from 'express';
import { SearchOptions } from 'ldapjs';
import { ILdapSDK, ILdapSDKConfig } from './ldap';
import { IUserAttributes } from './modules/search/interfaces';
import { ITokenUtil } from './modules/token';
import { IToken } from './modules/token/interfaces';

export interface ITokenConfig {
  secret: string;
  expiresIn: string;
}

export interface IRefreshTokenConfig {
  secret: string;
  expiresIn: string;
  cookieName: string;
  cookieSecure: boolean;
  cookieSameSite: 'lax' | 'strict' | 'none';
}

export interface IConfig {
  port: number;
  usersAllowList?: string[];
  groupsAllowList?: string[];
  ldap: ILdapSDKConfig;
  authToken: ITokenConfig;
  refreshToken?: IRefreshTokenConfig;
  admin?: {
    username?: string;
    password?: string;
  };
  anonymizeLogs?: boolean;
  logger: ILoggerConfig;
  allowedOriginsList?: string[];
}

export type Attributes = { [key: string]: string[] };

export interface IContext {
  loggerWithTraceId: ILoggerWithTraceIdAndCorrelationId;
  request: express.Request;
  response: express.Response;
  user: Maybe<IUser>;
  ldapSdk: ILdapSDK;
  config: IConfig;
  refreshToken?: IToken;
  token: ITokenUtil;
  anonymize: (fullMessage: string, anonymizedMessage: string) => string;
}

export interface IUser {
  username: string;
  isAdmin?: boolean;
  attributes?: IUserAttributes;
}

export interface ILdapOptions {
  filter: string;
  scope?: SearchOptions['scope'];
  attributes?: string[];
}
