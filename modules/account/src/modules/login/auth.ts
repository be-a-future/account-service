import { applyOperationName } from '@bafx/logger';
import { either, isLeft, Left, Maybe, Right } from '@bafx/utils';
import { IContext, ILdapOptions, IUser } from '../../interfaces';
import { checkUserAllowance, getLdapFilter } from '../../utils';
import { IPostProcess } from '../postProcess/interfaces';
import { doPostProcess } from '../postProcess/postProcess';

export const loginUser = async (context: IContext, username: string, password: string, options?: ILdapOptions, postProcess?: IPostProcess): Promise<Maybe<IUser>> => {
  const log = applyOperationName('loginUser', context.loggerWithTraceId);

  const isAllowed = checkUserAllowance(context, username, password);
  if (isLeft(isAllowed)) {
    return isAllowed;
  }

  if (isAllowed.value.isAdmin) {
    return isAllowed;
  }

  const ldapOptions = { ...options, filter: getLdapFilter(username, options?.filter) || '' };

  return either(
    (error) => {
      log.error(context.anonymize(`Could not login user ${username}`, 'Could not login'), error);
      return Left(error);
    },
    (attributes) => {
      return Right({
        username,
        attributes: postProcess ? doPostProcess(context.loggerWithTraceId, attributes, postProcess) : attributes,
      });
    },
    await context.ldapSdk.login(context.loggerWithTraceId, password, ldapOptions),
  );
};
