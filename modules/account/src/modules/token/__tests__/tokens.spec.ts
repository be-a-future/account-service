import { isLeft } from '@bafx/utils';
import { tokenUtils } from '../index';

describe('token expiration validation', () => {
  it('returns an error for an invalid per-request duration', () => {
    const result = tokenUtils().createToken({ username: 'user' }, { secret: 'secret', expiresIn: 'invalid' });
    expect(isLeft(result)).toBe(true);
    expect(result.value).toBe('Token expiration must be a valid duration of at least one second');
  });

  it('returns an error for an immediately expired token', () => {
    const result = tokenUtils().createToken({ username: 'user' }, { secret: 'secret', expiresIn: '0s' });
    expect(isLeft(result)).toBe(true);
  });

  it('issues a verifiable token for a valid duration', () => {
    const tokens = tokenUtils();
    const result = tokens.createToken({ username: 'user' }, { secret: 'secret', expiresIn: '1h' });
    expect(result).toMatchObject({ tag: 'right', value: { token: expect.any(String) } });
    if (!isLeft(result)) {
      expect(tokens.verifyToken('secret', result.value.token)).toMatchObject({ tag: 'right', value: { username: 'user' } });
    }
  });
});
