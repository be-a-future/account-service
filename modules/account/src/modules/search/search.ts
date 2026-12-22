import { applyOperationName } from '@bafx/logger';
import { isLeft } from '@bafx/utils';
import { GraphQLError } from 'graphql';
import { nonNull, queryField } from 'nexus';
import { Attributes, ILdapOptions } from '../../interfaces';
import { toAccountError } from '../accountError/tools';
import { IAccountError } from '../accountError/types';
import { getSearchQueryAttributes } from './getSearchQueryAttributes';
import { SearchInput, SearchResponse } from './types';
import { search } from './utils';

export const SearchQuery = queryField('search', {
  type: SearchResponse,
  args: { search: nonNull(SearchInput) },
  resolve: async (parent, args, context, info): Promise<IAccountError | { result: Attributes[] }> => {
    const logger = applyOperationName('SearchQuery', context.loggerWithTraceId);

    if (isLeft(context.user)) {
      logger.error('Failed to authenticate', context.user.value);
      throw new GraphQLError(context.user.value.message, { extensions: { code: 'UNAUTHENTICATED' } });
    }

    const options: ILdapOptions = { filter: args.search.filter, scope: args.search.scope || undefined, attributes: getSearchQueryAttributes(info) };

    const result = await search(context, options);

    if (isLeft(result)) {
      const error = toAccountError(result.value, 'Vyhledání uživatele se nezdařilo');
      logger.error(context.anonymize(`Failed to search user with options: ${JSON.stringify({ options })}`, 'Failed to search user'), new Error(error.message));
      return error;
    }

    logger.info(`Search user succeeded`);
    return { result: result.value };
  },
});
