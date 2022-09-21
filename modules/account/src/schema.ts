import { makeSchema } from 'nexus';
import { join } from 'path';
import { AccountError } from './modules/accountError/types';
import { Health } from './modules/health/health';
import { LoginQuery } from './modules/login/loginQuery';
import { LoginSuccess } from './modules/login/types';
import { Me } from './modules/me/me';
import { SearchQuery } from './modules/search/search';
import { SearchSuccess } from './modules/search/types';
import { UserGroups } from './modules/userGroups/types';
import { UserGroupsQuery } from './modules/userGroups/userGroups';

export const schema = makeSchema({
  types: [AccountError, Health, LoginQuery, LoginSuccess, Me, SearchQuery, SearchSuccess, UserGroupsQuery, UserGroups],
  outputs: {
    typegen: join(__dirname, '.', './generated/nexus-typegen.ts'),
    schema: join(__dirname, '.', './generated/schema.graphql'),
  },
  contextType: {
    module: join(__dirname, './interfaces.ts'),
    export: 'IContext',
  },
});
