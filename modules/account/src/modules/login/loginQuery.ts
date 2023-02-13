import { applyFunctionName } from '@falsy/logger';
import { isLeft, Optional } from 'fputils';
import { nonNull, queryField } from 'nexus';
import { ILdapOptions } from '../../interfaces';
import { toAccountError } from '../accountError/tools';
import { IAccountError } from '../accountError/types';
import { IPostProcess } from '../postProcess/interfaces';
import { loginUser } from './auth';
import { ILoginResponse, LoginInput, LoginResponse } from './types';

export const LoginQuery = queryField('login', {
  type: LoginResponse,
  args: { login: nonNull(LoginInput) },
  resolve: async (parent, args, context): Promise<IAccountError | ILoginResponse> => {
    const logger = applyFunctionName('LoginQuery', context.loggerWithTraceId);

    const options: Optional<ILdapOptions> = args.login.options
      ? {
          filter: args.login.options.filter,
          attributes: args.login.options?.attributes || undefined,
          scope: args.login.options.scope || undefined,
        }
      : undefined;

    const postProcess: Optional<IPostProcess> = args.login.postProcess
      ? {
          memberOf: {
            filter: args.login.postProcess.memberOf?.filter || undefined,
            beautify: args.login.postProcess.memberOf?.beautify || undefined,
          },
        }
      : undefined;

    const result = await loginUser(context, args.login.username, args.login.password, options, postProcess);
    if (isLeft(result)) {
      const error = toAccountError(result.value, `Chyba v přihlášení uživatele: ${args.login.username}`);
      logger.error(`Login failed for user ${args.login.username}`, new Error(error.message));
      return error;
    }

    logger.info(`Login success for user ${result.value.username}`);
    return result.value;
  },
});
