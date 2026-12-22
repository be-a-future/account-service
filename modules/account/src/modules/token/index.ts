import { Either, isLeft, Left, Maybe, Right } from '@bafx/utils';
import { decode, sign, SignOptions, verify } from 'jsonwebtoken';
import { ITokenConfig, IUser } from '../../interfaces';
import { IToken, IVerifiedToken } from './interfaces';

export type ITokenUtil = ReturnType<typeof tokenUtils>;

const getAuthorizationToken = (authorization?: string): Maybe<string> => {
  if (!authorization) {
    return Left(new Error('Missing token'));
  }
  const split = authorization.split(' ');
  if (split.length > 1) {
    const [_, accessToken] = split;
    if (!accessToken) {
      return Left(new Error('Missing token'));
    }
    return Right(accessToken);
  }
  return Right(authorization);
};

export const tokenUtils = () => {
  return {
    createToken: (user: IUser, { secret, expiresIn }: ITokenConfig): Either<string, IToken> => {
      // Duration strings come from configuration; jsonwebtoken validates them at runtime.
      const token = sign(user, secret, { expiresIn: expiresIn as SignOptions['expiresIn'] });
      const decoded = decode(token, { json: true });
      if (decoded?.exp) {
        return Right({ token, expiresIn: new Date(decoded.exp * 1000).toUTCString() });
      }
      return Left('Fail to create token');
    },
    verifyToken: (secret: ITokenConfig['secret'], authorization?: string): Maybe<IVerifiedToken> => {
      const token = getAuthorizationToken(authorization);
      if (isLeft(token)) {
        return token;
      }

      try {
        const verifiedToken = verify(token.value, secret) as IVerifiedToken;
        return Right(verifiedToken);
      } catch (error) {
        return Left(new Error(`Failed to verify user: ${error.message}`));
      }
    },
    getToken: getAuthorizationToken,
  };
};
