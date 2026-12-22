import { CookieOptions, Response } from 'express';
import { IRefreshTokenConfig } from '../../interfaces';
import { IToken } from './interfaces';

export const getRefreshTokenCookieOptions = (config: IRefreshTokenConfig): CookieOptions => ({
  httpOnly: true,
  secure: config.cookieSecure,
  sameSite: config.cookieSameSite,
  path: '/',
});

export const setRefreshTokenCookie = (response: Response, config: IRefreshTokenConfig, token: IToken): void => {
  response.cookie(config.cookieName, token.token, {
    ...getRefreshTokenCookieOptions(config),
    expires: new Date(token.expiresIn),
  });
};
