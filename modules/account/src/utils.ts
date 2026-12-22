import { applyOperationName, ILoggerWithTraceIdAndCorrelationIdAndOperationName } from '@bafx/logger';
import { curry, IRight, Left, Maybe, Optional, pipe, Right } from '@bafx/utils';
import crypto from 'crypto';
import { IConfig, IContext, ILdapOptions, IUser } from './interfaces';

export const anonymize = (config: IConfig) => (fullMessage: string, anonymizedMessage: string) => {
  if (config.anonymizeLogs) {
    return anonymizedMessage;
  }
  return fullMessage;
};

export const getLdapFilter = (username: string, filter?: ILdapOptions['filter']): string | undefined => filter && filter.split('{0}').join(username);
export const notEmpty = <TValue>(value: TValue | null | undefined): value is TValue => value !== null && value !== undefined;
const encrypt = (text: string) => crypto.createHash('sha512').update(text, 'utf8').digest('hex');
const trim = (value?: string): Optional<string> => value?.trim();

const isAdmin = (admin: IConfig['admin'], username: string, password: string) =>
  admin && admin.username && admin.password && admin.username === username && admin.password === encrypt(password);

const isUser = (user: string | IUser): user is IUser => typeof user === 'object' && user.hasOwnProperty('username');
const getUsername = (user: string | IUser): string => (isUser(user) ? user.username : user);
const toUser = (username: string | IUser): IUser => (isUser(username) ? username : { username });
const isString = (value: unknown): value is string => typeof value === 'string';
const isAdminUsername = (username: string | IUser, admin: IConfig['admin'], password?: string): username is string =>
  !!(isString(username) && password && isAdmin(admin, username, password));

const logAndReturnRight = curry((logger: ILoggerWithTraceIdAndCorrelationIdAndOperationName, logMessage: string, toReturn: IUser): IRight<IUser> => {
  logger.info(logMessage);
  return Right(toReturn);
});

const prepareResponse = (logger: ILoggerWithTraceIdAndCorrelationIdAndOperationName) => ({
  left: (logMessage: string, error: Error) => {
    logger.error(logMessage, error);
    return Left(error);
  },
  right: (logMessage: string) => logAndReturnRight(logger, logMessage),
});

export const checkUserAllowance = (context: IContext, user: string | IUser, password?: string): Maybe<IUser> => {
  const log = applyOperationName('checkUserAllowance', context.loggerWithTraceId);

  const { right, left } = prepareResponse(log);
  const adminRight = pipe(context.anonymize(`admin "${user}" allowed`, 'admin allowed'), right);

  if (isAdminUsername(user, context.config.admin, password)) {
    return adminRight({ username: user, isAdmin: true });
  }

  if (isUser(user) && user.isAdmin) {
    return adminRight(user);
  }

  const username = getUsername(user);
  const userRight = pipe(context.anonymize(`user "${username}" allowed`, 'user allowed'), right);

  if (!context.config.usersAllowList) {
    return userRight(toUser(user));
  }

  const exist = context.config.usersAllowList.includes(username);
  if (exist) {
    return userRight(toUser(user));
  }

  return left(context.anonymize(`Login failed for user "${username}". User not allowed to login.`, 'Login failed, user not allowed'), new Error(`data 52f not allowed to login`));
};

export const toList = (value?: string): string[] => (value ? value.split(',').map(trim).filter(notEmpty) : []);
export const pipeCond = (value: Optional<string>, fn: (val: string) => string[]): Optional<string[]> => {
  if (!value) {
    return undefined;
  }
  return fn(value);
};
