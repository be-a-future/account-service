import { inputObjectType, objectType, unionType } from 'nexus';
import { ScopeEnum } from '../../types';
import { isAccountError } from '../accountError/tools';
import { AccountError } from '../accountError/types';
import { contains, getGroups } from '../postProcess/postProcess';

export const SearchInput = inputObjectType({
  name: 'SearchInput',
  definition(t) {
    t.nonNull.string('filter');
    t.field('scope', { type: ScopeEnum });
  },
});

export const MemberOfPostProcessInput = inputObjectType({
  name: 'MemberOfPostProcessInput',
  definition(t) {
    t.string('filter');
    t.boolean('beautify');
  },
});

export const UserAttributes = objectType({
  name: 'UserAttributes',
  definition(t) {
    t.string('displayName');
    t.string('distinguishedName');
    t.string('givenName');
    t.list.nonNull.field({
      name: 'memberOf',
      type: 'String',
      args: { postProcess: MemberOfPostProcessInput },
      resolve: (parent, args, context) => {
        let result = (parent as { memberOf: string[] }).memberOf;
        const filter = args.postProcess?.filter;
        const beautify = args.postProcess?.beautify;

        if (filter) {
          result = result.filter(contains(filter));
        }

        if (beautify) {
          result = getGroups(context.loggerWithTraceId, result);
        }

        return result;
      },
    });
    t.string('password');
    t.string('sn');
    t.string('userPrincipalName');
    t.string('username');
    t.string('mail');
    t.string('department');
    t.string('lastLogon');
    t.string('whenChanged');
    t.string('whenCreated');
    t.string('sAMAccountName');
    t.string('uid', { description: 'OpenLdap implementation of "username" attribute' });
    t.string('dn', { description: 'OpenLdap implementation of "distinguishedName" attribute' });
    t.string('memberUid', { description: 'Members of a group' });
  },
});

export const SearchSuccess = objectType({
  name: 'SearchSuccess',
  definition(t) {
    t.nonNull.list.field('result', { type: UserAttributes });
  },
});

export const SearchResponse = unionType({
  name: 'SearchResponse',
  resolveType: (data) => (isAccountError(data) ? 'AccountError' : 'SearchSuccess'),
  description: 'User search result',
  definition: (t) => {
    t.members(SearchSuccess, AccountError);
  },
});
