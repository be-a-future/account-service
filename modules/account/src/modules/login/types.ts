import { inputObjectType, objectType, unionType } from 'nexus';
import { IUser } from '../../interfaces';
import { ScopeEnum } from '../../types';
import { isAccountError } from '../accountError/tools';
import { AccountError } from '../accountError/types';
import { UserAttributes } from '../search/types';
import { IToken } from '../token/interfaces';

export interface ILoginResponse {
  accessToken: IToken;
  username: IUser['username'];
  isAdmin?: IUser['isAdmin'];
  attributes?: IUser['attributes'];
}

const AccessToken = objectType({
  name: 'AccessToken',
  definition: (t) => {
    t.nonNull.string('token');
    t.nonNull.string('expiresIn');
  },
});

export const LoginSuccess = objectType({
  name: 'LoginSuccess',
  definition(t) {
    t.nonNull.field('accessToken', { type: AccessToken });
    t.nonNull.string('username');
    t.boolean('isAdmin');
    t.field('attributes', { type: UserAttributes });
  },
});

const PostProcessInput = inputObjectType({
  name: 'PostProcessInput',
  definition(t) {
    t.field('memberOf', {
      type: inputObjectType({
        name: 'memberOf',
        definition(t) {
          t.string('filter');
          t.boolean('beautify');
        },
      }),
    });
  },
});

const LdapOptionsInput = inputObjectType({
  name: 'LdapOptionsInput',
  definition(t) {
    t.nonNull.string('filter');
    t.field('scope', { type: ScopeEnum });
    t.list.nonNull.string('attributes');
  },
});

export const LoginInput = inputObjectType({
  name: 'LoginInput',
  definition(t) {
    t.nonNull.string('username');
    t.nonNull.string('password');
    t.field('options', { type: LdapOptionsInput });
    t.field('postProcess', { type: PostProcessInput });
  },
});

export const LoginResponse = unionType({
  name: 'LoginResponse',
  resolveType: (data) => (isAccountError(data) ? 'AccountError' : 'LoginSuccess'),
  definition: (t) => {
    t.members(LoginSuccess, AccountError);
  },
});
