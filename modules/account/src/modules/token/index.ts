import { Either, isLeft, Left, Maybe, Right } from '@bafx/utils';
import { decode, sign, verify } from 'jsonwebtoken';
import { ITokenConfig, IUser } from '../../interfaces';
import { tokenExpiration } from '../../validation';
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
      try {
        const token = sign(user, secret, { expiresIn: tokenExpiration(expiresIn) });
        const decoded = decode(token, { json: true });
        if (decoded?.exp) {
          return Right({ token, expiresIn: new Date(decoded.exp * 1000).toUTCString() });
        }
        return Left('Fail to create token');
      } catch (error) {
        return Left(error instanceof Error ? error.message : String(error));
      }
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
