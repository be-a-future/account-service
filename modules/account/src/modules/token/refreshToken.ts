import { applyOperationName, ILogger, ILoggerWithTraceIdAndCorrelationId } from '@bafx/logger';
import { isLeft, Left, Maybe, pipe, Right } from '@bafx/utils';
import { Request, Response } from 'express';
import { IConfig, IRefreshTokenConfig } from '../../interfaces';
import { getRequestLogger } from '../../logger';
import { anonymize } from '../../utils';
import { setRefreshTokenCookie } from './cookies';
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

const getRefreshToken = <T>(request: IRefreshTokenRequest<T>, cookieName: string): string | undefined => {
  const token = request.cookies[cookieName];
  if (!token) {
    return;
  }
  return token;
};

const generateTokens = <T>(
  config: IConfig,
  refreshTokenConfig: IRefreshTokenConfig,
  logger: ILoggerWithTraceIdAndCorrelationId,
  request: IRefreshTokenRequest<T>,
): Maybe<{ accessToken: IToken; refreshToken: IToken }> => {
  const log = applyOperationName('generateTokens', logger);
  log.debug('Generate tokens initiated');
  const { verifyToken, createToken } = tokenUtils();

  const verified = verifyToken(refreshTokenConfig.secret, getRefreshToken(request, refreshTokenConfig.cookieName));
  if (isLeft(verified)) {
    log.error(`Failed to verify refresh token`, verified.value);
    return verified;
  }

  const { exp, iat, ...user } = verified.value;

  const accessToken = createToken(user, config.authToken);
  const refreshToken = createToken(user, {
    ...refreshTokenConfig,
    expiresIn: request.query.refreshTokenExpiresIn ?? refreshTokenConfig.expiresIn,
  });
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
    const withTraceId = getRequestLogger(logger, req);
    const log = applyOperationName('/refresh_token', withTraceId);
    log.debug('/refresh_token initiated');

    const result = generateTokens(config, refreshTokenConfig, withTraceId, req);
    if (isLeft(result)) {
      log.error(`Failed to refresh tokens`, result.value);
      res.status(400).end();
      return;
    }

    log.info(`Refresh tokens succeeded`);
    setRefreshTokenCookie(res, refreshTokenConfig, result.value.refreshToken);
    res.json({
      accessToken: result.value.accessToken.token,
      expiresIn: result.value.accessToken.expiresIn,
    });
    return;
  };
