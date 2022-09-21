import { objectType, unionType } from 'nexus';
import { isAccountError } from '../accountError/tools';
import { AccountError } from '../accountError/types';

export interface IUserGroups {
  groups: string[];
}

export const UserGroups = objectType({
  name: 'UserGroups',
  definition(t) {
    t.nonNull.list.nonNull.string('groups');
  },
});

export const UserGroupsResponse = unionType({
  name: 'UserGroupsResponse',
  resolveType: (data) => (isAccountError(data) ? 'AccountError' : 'UserGroups'),
  definition(t) {
    t.members(UserGroups, AccountError);
  },
});
