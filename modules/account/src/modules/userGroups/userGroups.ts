import { applyOperationName } from '@bafx/logger';
import { isLeft, Optional } from '@bafx/utils';
import { GraphQLError } from 'graphql';
import { nonNull, queryField } from 'nexus';
import { toAccountError } from '../accountError/tools';
import { IAccountError } from '../accountError/types';
import { IPostProcess } from '../postProcess/interfaces';
import { MemberOfPostProcessInput, SearchInput } from '../search/types';
import { search } from '../search/utils';
import { IUserGroups, UserGroupsResponse } from './types';
import { getUserGroups } from './utils';

export const UserGroupsQuery = queryField('userGroups', {
  type: UserGroupsResponse,
  args: {
    search: nonNull(SearchInput),
    postProcess: MemberOfPostProcessInput,
  },
  resolve: async (parent, args, context): Promise<IAccountError | IUserGroups> => {
    const logger = applyOperationName('user-groups', context.loggerWithTraceId);
    if (isLeft(context.user)) {
      logger.error('Failed to authenticate', context.user.value);
      throw new GraphQLError(context.user.value.message, { extensions: { code: 'UNAUTHENTICATED' } });
    }

    const filter = args.search.filter;
    const options = { attributes: ['memberOf'], scope: args.search.scope || undefined, filter };

    const user = await search(context, options);
    if (isLeft(user)) {
      const error = toAccountError(user.value, 'Vyhledání uživatele se nezdařilo');
      logger.error(`Failed to search user`, new Error(error.message));
      return error;
    }

    logger.info(`User search succeeded`);
    if (user.value.length === 0) {
      logger.info(`User not found`);
      return { groups: [] };
    }

    const postProcess: Optional<IPostProcess> = args.postProcess
      ? {
          memberOf: {
            filter: args.postProcess.filter || undefined,
            beautify: args.postProcess.beautify || undefined,
          },
        }
      : undefined;

    const groups = await getUserGroups(context, user.value[0].memberOf, postProcess);
    if (isLeft(groups)) {
      const error = toAccountError(groups.value, 'Vyhledání skupin uživatele se nezdařilo');
      logger.error(`Search for user groups failed`, new Error(error.message));
      return error;
    }

    logger.info(`Search for user groups succeeded`);
    return { groups: groups.value };
  },
});
