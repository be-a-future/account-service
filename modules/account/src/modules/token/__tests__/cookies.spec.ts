import { IRefreshTokenConfig } from '../../../interfaces';
import { getRefreshTokenCookieOptions } from '../cookies';

describe('refresh-token cookie options', () => {
  const config: IRefreshTokenConfig = { cookieSameSite: 'lax', cookieName: 'refreshToken', cookieSecure: true, secret: 'secret', expiresIn: '1d' };

  it('should enable HTTPS-only cookies when configured', () => {
    expect(getRefreshTokenCookieOptions(config)).toEqual({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
  });

  it('should allow HTTP cookies when configured', () => {
    expect(getRefreshTokenCookieOptions({ ...config, cookieSecure: false }).secure).toBe(false);
  });

  it('should apply configured cross-site cookie settings', () => {
    expect(getRefreshTokenCookieOptions({ ...config, cookieSameSite: 'none' })).toEqual({ httpOnly: true, secure: true, sameSite: 'none', path: '/' });
  });
});
