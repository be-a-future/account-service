import { applyFunctionName, applyTraceId, ILogger, ILoggerWithTraceId } from '@falsy/logger';
import { Request, Response } from 'express';
import { isLeft, Left, Maybe, pipe, Right } from 'fputils';
import { IConfig, IRefreshTokenConfig } from '../../interfaces';
import { anonymize } from '../../utils';
import { tokenUtils } from './index';
import { IToken } from './interfaces';

type IRefreshTokenRequest<T> = Request<T, IRefreshTokenResponse, IRefreshTokenArgs, IRefreshTokenArgs>;
export interface IRefreshTokenArgs {
  refreshTokenExpiresIn?: string;
}

interface IRefreshTokenResponse {
  accessToken: string;
  expiresIn: string;
}

const getRefreshToken = <T>(req: IRefreshTokenRequest<T>): string | undefined => {
  const token = req.cookies.refreshToken;
  if (!token) {
    return;
  }
  return token;
};

const generateTokens = <T>(
  config: IConfig,
  refreshTokenConfig: IRefreshTokenConfig,
  logger: ILoggerWithTraceId,
  req: IRefreshTokenRequest<T>,
): Maybe<{ accessToken: IToken; refreshToken: IToken }> => {
  const log = applyFunctionName('generateTokens', logger);
  log.debug('Generate tokens initiated');
  const { verifyToken, createToken } = tokenUtils();

  const verified = verifyToken(refreshTokenConfig.secret, getRefreshToken(req));
  if (isLeft(verified)) {
    log.error(`Failed to verify refresh token`, verified.value);
    return verified;
  }

  const { exp, iat, ...user } = verified.value;

  const accessToken = createToken(user, config.authToken);
  const refreshToken = createToken(user, { ...refreshTokenConfig, expiresIn: req.query.refreshTokenExpiresIn ?? refreshTokenConfig.expiresIn });
  if (isLeft(accessToken)) {
    return Left(new Error(accessToken.value));
  }
  if (isLeft(refreshToken)) {
    return Left(new Error(refreshToken.value));
  }

  pipe(anonymize(config)(`Generate tokens succeeded for user: ${user.username}`, 'Generate tokens succeeded'), log.info);
  return Right({
    accessToken: accessToken.value,
    refreshToken: refreshToken.value,
  });
};

export const refreshToken =
  (config: IConfig, refreshTokenConfig: IRefreshTokenConfig, logger: ILogger) =>
  <T>(req: IRefreshTokenRequest<T>, res: Response): void => {
    const withTraceId = applyTraceId(req.get('X-Trace-Id'), logger);
    const log = applyFunctionName('/refresh_token', withTraceId);
    log.debug('/refresh_token initiated');

    const result = generateTokens(config, refreshTokenConfig, withTraceId, req);
    if (isLeft(result)) {
      log.error(`Failed to refresh tokens`, result.value);
      res.status(400).end();
      return;
    }

    log.info(`Refresh tokens succeeded`);
    res.cookie(refreshTokenConfig.cookieName, result.value.refreshToken.token, { expires: new Date(result.value.refreshToken.expiresIn) });
    res.json({ accessToken: result.value.accessToken.token, expiresIn: result.value.accessToken.expiresIn });
    return;
  };
