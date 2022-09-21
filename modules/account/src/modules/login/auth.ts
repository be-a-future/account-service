import { either, isLeft, Left, Maybe, Right } from 'fputils';
import { applyFunctionName } from 'logger';
import { IContext, ILdapOptions, IUser } from '../../interfaces';
import { checkUserAllowance, getLdapFilter } from '../../utils';
import { IPostProcess } from '../postProcess/interfaces';
import { doPostProcess } from '../postProcess/postProcess';
import { ILoginResponse } from './types';

const login = async (context: IContext, username: string, password: string, options?: ILdapOptions, postProcess?: IPostProcess): Promise<Maybe<IUser>> => {
  const log = applyFunctionName('login', context.loggerWithTraceId);

  const isAllowed = checkUserAllowance(context, username, password);
  if (isLeft(isAllowed)) {
    return isAllowed;
  }

  if (isAllowed.value.isAdmin) {
    return isAllowed;
  }

  const ldapOptions = { ...options, filter: getLdapFilter(username, options?.filter) || '' };

  try {
    return either(
      (error) => {
        log.error(`Could not login user ${username}`, error);
        return Left(error);
      },
      (attributes) => {
        return Right({
          username,
          attributes: doPostProcess(context.loggerWithTraceId, attributes, postProcess),
        });
      },
      await context.ldapSdk.login(context.loggerWithTraceId, password, ldapOptions),
    );
  } catch (e) {
    log.error(`Login failed for user ${username}: `, e);
    return Left(e);
  }
};

export const loginUser = async (context: IContext, username: string, password: string, options?: ILdapOptions, postProcess?: IPostProcess): Promise<Maybe<ILoginResponse>> =>
  either(
    Left,
    (user) => {
      if (context.config.refreshToken) {
        const refreshToken = context.token.createToken(user, context.config.refreshToken);
        if (isLeft(refreshToken)) {
          return Left(new Error(refreshToken.value));
        }
        context.refreshToken = refreshToken.value;
      }

      const accessToken = context.token.createToken(user, context.config.authToken);
      if (isLeft(accessToken)) {
        return Left(new Error(accessToken.value));
      }

      return Right({
        ...user,
        accessToken: accessToken.value,
      });
    },
    await login(context, username, password, options, postProcess),
  );
