import { applyOperationName } from '@bafx/logger';
import { isLeft } from '@bafx/utils';
import { GraphQLError } from 'graphql';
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
    const logger = applyOperationName('Me', context.loggerWithTraceId);

    if (isLeft(context.user)) {
      logger.error('Failed to authenticate', context.user.value);
      throw new GraphQLError(context.user.value.message, { extensions: { code: 'UNAUTHENTICATED' } });
    }

    const isAllowed = checkUserAllowance(context, context.user.value);
    if (isLeft(isAllowed)) {
      const errorMessage = context.anonymize(`User "${context.user.value.username}" is not allowed`, 'User not allowed');
      throw new GraphQLError(errorMessage, { extensions: { code: 'UNAUTHENTICATED' } });
    }

    const groupsAllowance = hasUserAllowedGroup(context.config.groupsAllowList, context.user.value);
    if (isLeft(groupsAllowance)) {
      throw new GraphQLError(toAccountError(groupsAllowance.value, 'User not in allowed groups').messageLocal, { extensions: { code: 'UNAUTHENTICATED' } });
    }

    return context.user.value;
  },
});
