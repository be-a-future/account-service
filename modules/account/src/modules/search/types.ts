import { Nullable } from '@bafx/utils';
import { inputObjectType, objectType, unionType } from 'nexus';
import path from 'path';
import { ScopeEnum } from '../../types';
import { notEmpty } from '../../utils';
import { isAccountError } from '../accountError/tools';
import { AccountError } from '../accountError/types';
import { beautifyGroup, contains, getGroups } from '../postProcess/postProcess';
import { IUserAttributes } from './interfaces';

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

const isString = (value?: Nullable<string | string[]>): value is string => typeof value === 'string';
const mapToString =
  (prop: keyof IUserAttributes) =>
  (root: IUserAttributes): Nullable<string> => {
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
  sourceType: {
    module: path.join(__dirname, 'interfaces.ts'),
    export: 'IUserAttributes',
  },
  definition(t) {
    t.string('displayName', { resolve: mapToString('displayName') });
    t.string('distinguishedName', { resolve: mapToString('distinguishedName') });
    t.string('givenName', { resolve: mapToString('givenName') });
    t.list.nonNull.string('memberOf', {
      args: { postProcess: MemberOfPostProcessInput },
      resolve: (parent, args, context) => {
        let memberOf = parent.memberOf;
        if (!memberOf) {
          return null;
        }

        const filter = args.postProcess?.filter;
        const beautify = args.postProcess?.beautify;

        if (filter) {
          memberOf = memberOf.filter(contains(filter));
        }

        if (beautify) {
          memberOf = getGroups(context.loggerWithTraceId, memberOf);
        }

        return memberOf;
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
    t.string('cn', { resolve: mapToString('cn'), description: 'Common Name attribute, which contains the name of the object' });
    t.string('description', { resolve: mapToString('description') });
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
      resolve: (parent, args) => {
        if (!parent.memberUid) {
          return null;
        }
        if (args?.postProcess?.beautify) {
          return parent.memberUid.map(beautifyGroup).filter(notEmpty);
        }
        return parent.memberUid;
      },
    });
    t.string('telephoneNumber', { resolve: mapToString('telephoneNumber') });
    t.string('DEPARTMENT', { resolve: mapToString('DEPARTMENT'), deprecation: 'Hotfix, do not use. It will be removed in future!' });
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
