import { Nullable } from 'fputils';
import { inputObjectType, objectType, unionType } from 'nexus';
import { ScopeEnum } from '../../types';
import { notEmpty } from '../../utils';
import { isAccountError } from '../accountError/tools';
import { AccountError } from '../accountError/types';
import { beautifyGroup, contains, getGroups } from '../postProcess/postProcess';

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

const isString = (value: Nullable<string | string[]>): value is string => typeof value === 'string';
const mapToString =
  <T extends Record<string, Nullable<string | string[]>>>(prop: string) =>
  (root: T): Nullable<string> => {
    const exist = root[prop];
    if (isString(exist)) {
      return exist;
    }
    if (Array.isArray(exist)) {
      return exist[0] ?? null;
    }
    return null;
  };

export const UserAttributes = objectType({
  name: 'UserAttributes',
  definition(t) {
    t.string('displayName', { resolve: mapToString('displayName') });
    t.string('distinguishedName', { resolve: mapToString('distinguishedName') });
    t.string('givenName', { resolve: mapToString('givenName') });
    t.list.nonNull.string('memberOf', {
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
    t.string('password', { resolve: mapToString('password') });
    t.string('sn', { resolve: mapToString('sn') });
    t.string('userPrincipalName', { resolve: mapToString('userPrincipalName') });
    t.string('username', { resolve: mapToString('username') });
    t.string('mail', { resolve: mapToString('mail') });
    t.string('department', { resolve: mapToString('department') });
    t.string('lastLogon', { resolve: mapToString('lastLogon') });
    t.string('whenChanged', { resolve: mapToString('whenChanged') });
    t.string('whenCreated', { resolve: mapToString('whenCreated') });
    t.string('sAMAccountName', { resolve: mapToString('sAMAccountName') });
    t.string('uid', { resolve: mapToString('uid'), description: 'OpenLdap implementation of "username" attribute' });
    t.string('dn', { resolve: mapToString('dn'), description: 'OpenLdap implementation of "distinguishedName" attribute' });
    t.list.nonNull.string('memberUid', {
      description: 'Members of a group',
      args: {
        postProcess: inputObjectType({
          name: 'MemberUidPostProcessInput',
          definition(t) {
            t.boolean('beautify');
          },
        }),
      },
      resolve: (root, args): string[] => {
        const parent = root as { memberUid: string[] };
        if (args?.postProcess?.beautify) {
          return parent.memberUid.map(beautifyGroup).filter(notEmpty);
        }
        return parent.memberUid;
      },
    });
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
