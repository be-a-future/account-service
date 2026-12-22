import { getEnvironment } from '../environment';

describe('environment string options', () => {
  it('should accept lax', () => {
    const env = getEnvironment({ SAME_SITE: 'lax' });
    const sameSite: 'lax' | 'strict' | 'none' | undefined = env.string('SAME_SITE', { oneOf: ['lax', 'strict', 'none'] });
    expect(sameSite).toBe('lax');
  });

  it('should accept strict', () => {
    const env = getEnvironment({ SAME_SITE: 'strict' });
    const sameSite: 'lax' | 'strict' | 'none' | undefined = env.string('SAME_SITE', { oneOf: ['lax', 'strict', 'none'] });
    expect(sameSite).toBe('strict');
  });

  it('should accept none', () => {
    const env = getEnvironment({ SAME_SITE: 'none' });
    const sameSite: 'lax' | 'strict' | 'none' | undefined = env.string('SAME_SITE', { oneOf: ['lax', 'strict', 'none'] });
    expect(sameSite).toBe('none');
  });

  it('should accept boolean string true', () => {
    const env = getEnvironment({ SECURE: 'true' });
    expect(env.string('SECURE', { oneOf: ['true', 'false'] })).toBe('true');
  });

  it('should accept boolean string false', () => {
    const env = getEnvironment({ SECURE: 'false' });
    expect(env.string('SECURE', { oneOf: ['true', 'false'] })).toBe('false');
  });

  it('should leave missing values undefined for caller defaults', () => {
    expect(getEnvironment({}).string('SAME_SITE', { oneOf: ['lax', 'strict', 'none'] })).toBeUndefined();
  });

  it('should accept explicit required value true', () => {
    const env = getEnvironment({ SECURE: 'true' });
    const secure: 'true' | 'false' = env.stringRequired('SECURE', { oneOf: ['true', 'false'] });
    expect(secure).toBe('true');
    expect(env.getErrors().required).toEqual([]);
  });

  it('should accept explicit required value false', () => {
    const env = getEnvironment({ SECURE: 'false' });
    const secure: 'true' | 'false' = env.stringRequired('SECURE', { oneOf: ['true', 'false'] });
    expect(secure).toBe('false');
    expect(env.getErrors().required).toEqual([]);
  });

  it('should report a missing required choice', () => {
    const env = getEnvironment({});
    env.stringRequired('SECURE', { oneOf: ['true', 'false'] });
    expect(env.getErrors().required).toEqual(['SECURE']);
  });

  it('should reject invalid required value an empty string', () => {
    const env = getEnvironment({ SECURE: '' });
    expect(() => env.stringRequired('SECURE', { oneOf: ['true', 'false'] })).toThrow('SECURE must be one of: true, false');
  });

  it('should reject invalid required value invalid', () => {
    const env = getEnvironment({ SECURE: 'invalid' });
    expect(() => env.stringRequired('SECURE', { oneOf: ['true', 'false'] })).toThrow('SECURE must be one of: true, false');
  });

  it('should reject invalid required value TRUE', () => {
    const env = getEnvironment({ SECURE: 'TRUE' });
    expect(() => env.stringRequired('SECURE', { oneOf: ['true', 'false'] })).toThrow('SECURE must be one of: true, false');
  });

  it('should reject invalid value invalid', () => {
    expect(() => getEnvironment({ SAME_SITE: 'invalid' }).string('SAME_SITE', { oneOf: ['lax', 'strict', 'none'] })).toThrow('SAME_SITE must be one of: lax, strict, none');
  });

  it('should reject invalid value an empty string', () => {
    expect(() => getEnvironment({ SAME_SITE: '' }).string('SAME_SITE', { oneOf: ['lax', 'strict', 'none'] })).toThrow('SAME_SITE must be one of: lax, strict, none');
  });

  it('should reject invalid value Lax', () => {
    expect(() => getEnvironment({ SAME_SITE: 'Lax' }).string('SAME_SITE', { oneOf: ['lax', 'strict', 'none'] })).toThrow('SAME_SITE must be one of: lax, strict, none');
  });

  it('should reject invalid value  lax ', () => {
    expect(() => getEnvironment({ SAME_SITE: ' lax ' }).string('SAME_SITE', { oneOf: ['lax', 'strict', 'none'] })).toThrow('SAME_SITE must be one of: lax, strict, none');
  });

  it('should preserve unconstrained strings and existing environment methods', () => {
    const env = getEnvironment({ NAME: 'account', ENABLED: 'false', PORT: '3000' });
    expect(env.string('NAME')).toBe('account');
    expect(env.boolean('ENABLED')).toBe(false);
    expect(env.integer('PORT')).toBe(3000);
    env.stringRequired('MISSING');
    expect(env.getErrors().required).toEqual(['MISSING']);
  });

  it('reports malformed required integers instead of truncating them', () => {
    const env = getEnvironment({ PORT: '3000junk' });
    expect(env.integerRequired('PORT')).toBeUndefined();
    expect(env.getErrors()).toMatchObject({ required: ['PORT'], validationErrors: [{ key: 'PORT', message: expect.stringContaining('safe integer') }] });
  });

  it('reports malformed optional integers', () => {
    const env = getEnvironment({ PAGE_LIMIT: '1.5' });
    expect(env.integer('PAGE_LIMIT')).toBeUndefined();
    expect(env.getErrors()).toMatchObject({ required: [], validationErrors: [{ key: 'PAGE_LIMIT' }] });
  });

  it('preserves zero and false as valid required values', () => {
    const env = getEnvironment({ PORT: '0', ENABLED: 'false' });
    expect(env.integerRequired('PORT')).toBe(0);
    expect(env.booleanRequired('ENABLED')).toBe(false);
    expect(env.getErrors()).toEqual({ required: [], validationErrors: [] });
  });

  it('accepts the new numeric and case-insensitive boolean forms', () => {
    const env = getEnvironment({ ENABLED: ' 1 ', DISABLED: 'FALSE' });
    expect(env.boolean('ENABLED')).toBe(true);
    expect(env.boolean('DISABLED')).toBe(false);
    expect(env.getErrors().validationErrors).toEqual([]);
  });
});
