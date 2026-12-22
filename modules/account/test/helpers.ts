import { loggerMocked } from '@bafx/logger';
import http from 'http';
import { serverMock } from 'ldap-mock';
import { IGroup } from 'ldap-mock/lib/tools';
import fetch from 'node-fetch';
import { IConfig } from '../src/interfaces';
import { ILdapSDKConfig } from '../src/ldap';
import { IRefreshTokenArgs } from '../src/modules/token/refreshToken';
import server from '../src/server';

interface ILdapMockUser {
  password: string;
  username: string;
  givenName: string;
  sn: string;
  displayName: string;
  memberOf?: string[];
  userPrincipalName: string;
  distinguishedName: string;
  passwordExpired?: boolean;
  accountDisabled?: boolean;
  accountExpired?: boolean;
  accountLocked?: boolean;
  logonHours?: boolean;
  logonWorkstation?: boolean;
  pwdReset?: boolean;
  mail?: string;
  memberUid?: string[];
  DEPARTMENT?: string;
  telephoneNumber?: string;
}

export const start = (config: IConfig): Promise<http.Server> => server(config);
export const close = (server: http.Server) => new Promise((resolve) => server.close(resolve));

export const ldapConfig: ILdapSDKConfig = {
  serverUrl: 'ldap://0.0.0.0:1234',
  suffix: 'DC=example,DC=com',
  usersBaseDN: 'CN=Users,DC=example,DC=com',
  bindDN: 'CN=Administrator,CN=Users,DC=example,DC=com',
  bindPassword: 'ldap-password',
  loginTimeout: 2000,
  loginConnectionTimeout: 3000,
  searchTimeout: 3000,
  searchConnectionTimeout: 4000,
  searchPageSize: 100,
};

export const config: IConfig = {
  port: 3000,
  ldap: ldapConfig,
  authToken: {
    secret: 'heslo',
    expiresIn: '20s',
  },
  refreshToken: {
    secret: 'heslo2',
    expiresIn: '200s',
    cookieName: 'refreshToken',
    cookieSecure: false,
    cookieSameSite: 'lax',
  },
  admin: {
    username: 'Joe',
    password: 'c7ad44cbad762a5da0a452f9e854fdc1e0e7a52a38015f23f3eab1d80b931dd472634dfac71cd34ebc35d16ab7fb8a90c81f975113d6c7538dc69dd8de9077ec',
  },
  logger: {
    informationSystem: 'account-test',
    serviceName: 'account',
    environment: 'test',
  },
  allowedOriginsList: ['http://localhost'],
};

export const ldapUser: ILdapMockUser = {
  password: 'password',
  username: 'user',
  givenName: 'John',
  sn: 'Snow',
  displayName: 'SNOW John',
  memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
  userPrincipalName: 'user@example.com',
  distinguishedName: 'CN=SNOW John,CN=Users,DC=example,DC=com',
};

export const ldapGroups: IGroup[] = [
  {
    name: 'CN=Parent-Admins,OU=Groups,CN=example,CN=com',
    children: [{ name: 'CN=Child-Admins,OU=Groups,CN=example,CN=com' }],
  },
  { name: 'CN=Audit,OU=Groups,CN=example,CN=com' },
  { name: 'CN=Marketing,OU=Groups,CN=example,CN=com' },
];

export const ldapServerMock = (port: number, config: ILdapSDKConfig, users: ILdapMockUser[], groups: IGroup[] = ldapGroups): Promise<{ close: () => Promise<void> }> =>
  serverMock({
    logger: loggerMocked,
    port,
    ...config,
    ldapUsers: JSON.stringify({
      users,
      groups,
    }),
  });

export const getAdminAccessToken = async (): Promise<string> => {
  const response = await fetch('http://0.0.0.0:3000', {
    method: 'POST',
    body: JSON.stringify({
      variables: {
        login: {
          username: config.admin?.username,
          password: 'admin',
        },
      },
      query: `
        query Login($login: LoginInput!) {
          login(login: $login) {
            ... on LoginSuccess {
              accessToken {
                token
              }
            }
          }
        }
      `,
    }),
    headers: { 'Content-Type': 'application/json' },
  });

  const parsed = await response.json();

  return parsed.data.login.accessToken.token;
};

const defaultAttributes = ['displayName', 'memberOf', 'distinguishedName', 'mail'];

export const loginQuery = async (username: string, password: string, attributes = defaultAttributes, refreshTokenExpiresIn?: string) =>
  fetch('http://0.0.0.0:3000', {
    method: 'POST',
    body: JSON.stringify({
      variables: {
        login: {
          username,
          password,
          refreshTokenExpiresIn,
          options: {
            filter: '(&(objectcategory=user)(sAMAccountName={0}))',
            scope: 'sub',
            attributes,
          },
          postProcess: {
            memberOf: {
              beautify: true,
            },
          },
        },
      },
      query: `query Login($login: LoginInput!, $refreshTokenExpiresIn: String) {
      login(login: $login) {
        ... on LoginSuccess {
          accessToken(refreshTokenExpiresIn: $refreshTokenExpiresIn) {
            token
            expiresIn  
          }
          username
          isAdmin
          attributes {
            displayName
            distinguishedName
            memberUid
          }
        }
        ... on AccountError {
          key
          message
          messageLocal
        }
      }
    }`,
    }),
    headers: { 'Content-Type': 'application/json' },
  });

export const refreshTokenRequest = async (refreshToken: string, refreshTokenExpiresIn?: IRefreshTokenArgs['refreshTokenExpiresIn'], cookieName = 'refreshToken') =>
  fetch(`http://0.0.0.0:3000/refresh_token${refreshTokenExpiresIn ? `?refreshTokenExpiresIn=${refreshTokenExpiresIn}` : ''}`, {
    headers: {
      cookie: `${cookieName}=${refreshToken}`,
    },
  });

export const getCookiesToken = (cookies: string): string[] => cookies?.split('=').flatMap((value) => value.split(';'));
