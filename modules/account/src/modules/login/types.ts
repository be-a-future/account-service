import { applyOperationName } from '@bafx/logger';
import { isLeft } from '@bafx/utils';
import { inputObjectType, objectType, stringArg, unionType } from 'nexus';
import { IUser } from '../../interfaces';
import { ScopeEnum } from '../../types';
import { isAccountError } from '../accountError/tools';
import { AccountError } from '../accountError/types';
import { UserAttributes } from '../search/types';
import { mapAttributes } from './utils';

export interface ILoginResponse {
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
    t.nonNull.field('accessToken', {
      type: AccessToken,
      args: {
        refreshTokenExpiresIn: stringArg({
          description:
            'Imperatively sets refresh token expiration in human readable string format such as: "10h = 10 hours, 2d = 2 days,...". More info can be found here: https://github.com/vercel/ms',
        }),
      },
      resolve: (root, args, context) => {
        const parent = root as { attributes: IUser['attributes']; username: string; isAdmin?: boolean };
        const user: IUser = { attributes: parent.attributes ? mapAttributes(parent.attributes) : undefined, username: parent.username, isAdmin: parent.isAdmin };
        const logger = applyOperationName('accessToken', context.loggerWithTraceId);

        if (context.config.refreshToken) {
          const refreshToken = context.token.createToken(user, { ...context.config.refreshToken, expiresIn: args.refreshTokenExpiresIn ?? context.config.refreshToken.expiresIn });
          if (isLeft(refreshToken)) {
            const error = new Error(refreshToken.value as string);
            logger.error(`Failed to create a refresh token for user: ${parent.username}`, error);
            throw error;
          }
          context.refreshToken = refreshToken.value;
        }

        const accessToken = context.token.createToken(user, context.config.authToken);
        if (isLeft(accessToken)) {
          const error = new Error(accessToken.value as string);
          logger.error(`Failed to create access token for user: ${parent.username}`, error);
          throw error;
        }

        return accessToken.value;
      },
    });
    t.field('attributes', { type: UserAttributes });
    t.nonNull.string('username');
    t.boolean('isAdmin');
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
