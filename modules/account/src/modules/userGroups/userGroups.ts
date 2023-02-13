import { applyFunctionName } from '@falsy/logger';
import { AuthenticationError } from 'apollo-server-core';
import { isLeft, Optional } from 'fputils';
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
    const logger = applyFunctionName('user-groups', context.loggerWithTraceId);
    if (isLeft(context.user)) {
      logger.error('Failed to authenticate', context.user.value);
      throw new AuthenticationError(context.user.value.message);
    }

    const filter = args.search.filter;
    const options = { attributes: ['memberOf'], scope: args.search.scope || undefined, filter };

    const user = await search(context, options);
    if (isLeft(user)) {
      const error = toAccountError(user.value, 'Vyhledání uživatele se nezdařilo');
      logger.error(`Failed to search user using search options: ${JSON.stringify(options)}`, new Error(error.message));
      return error;
    }

    logger.info(`User search succeeded with filter: ${filter}`);
    if (user.value.length === 0) {
      logger.info(`User not found with filter: ${filter}`);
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
      logger.error(`Search for user groups failed with filter: ${filter}`, new Error(error.message));
      return error;
    }

    logger.info(`Search for user groups succeeded. ${JSON.stringify({ groups: groups.value })}`);
    return { groups: groups.value };
  },
});
