import { applyFunctionName } from '@falsy/logger';
import { AuthenticationError } from 'apollo-server-core';
import { isLeft } from 'fputils';
import { objectType, queryField } from 'nexus';
import { IContext, IUser } from '../../interfaces';
import { hasUserAllowedGroup } from '../../ldap/allowGroups';
import { checkUserAllowance } from '../../utils';
import { toAccountError } from '../accountError/tools';
import { UserAttributes } from '../search/types';

const User = objectType({
  name: 'User',
  definition(t) {
    t.nonNull.string('username');
    t.boolean('isAdmin');
    t.field('attributes', { type: UserAttributes });
  },
});

export const Me = queryField('me', {
  type: User,
  resolve: async (parent, args, context: IContext): Promise<IUser> => {
    const logger = applyFunctionName('Me', context.loggerWithTraceId);

    if (isLeft(context.user)) {
      logger.error('Failed to authenticate', context.user.value);
      throw new AuthenticationError(context.user.value.message);
    }

    const isAllowed = checkUserAllowance(context, context.user.value);
    if (isLeft(isAllowed)) {
      const errorMessage = context.anonymize(`User "${context.user.value.username}" is not allowed`, 'User not allowed');
      throw new AuthenticationError(errorMessage);
    }

    const groupsAllowance = hasUserAllowedGroup(context.config.groupsAllowList, context.user.value);
    if (isLeft(groupsAllowance)) {
      throw new AuthenticationError(toAccountError(groupsAllowance.value, 'User not in allowed groups').messageLocal);
    }

    return context.user.value;
  },
});
