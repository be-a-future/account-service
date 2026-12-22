import { Left, Right } from '@bafx/utils';
import { hasUserAllowedGroup } from '../allowGroups';

describe('hasUserAllowedGroup', () => {
  const ldapError = Error('not-in-allowed-groups');

  it('should fail when groups from config is empty array', () => {
    expect(hasUserAllowedGroup([], [])).toEqual(Left(ldapError));
    expect(hasUserAllowedGroup([''], [])).toEqual(Left(ldapError));
  });

  it('should success when no allow group list defined', () => {
    expect(hasUserAllowedGroup(undefined, [])).toEqual(Right(undefined));
    expect(hasUserAllowedGroup(undefined, [{ type: 'memberOf', vals: ['CN=b,DC=example,DC=com'] }])).toEqual(Right(undefined));
  });

  it('should fail when user not in any group', () => {
    expect(hasUserAllowedGroup(['a'], [])).toEqual(Left(ldapError));
  });

  it('should fail when user groups has no match with allowed groups', () => {
    expect(hasUserAllowedGroup(['a'], [{ type: 'memberOf', vals: ['CN=b,DC=example,DC=com'] }])).toEqual(Left(ldapError));
    expect(hasUserAllowedGroup(['a', 'b', 'c'], [{ type: 'memberOf', vals: ['CN=e,DC=example,DC=com'] }])).toEqual(Left(ldapError));
    expect(hasUserAllowedGroup(['A'], [{ type: 'memberOf', vals: ['CN=a,DC=example,DC=com'] }])).toEqual(Left(ldapError));
  });

  it('should success when allowed groups contains user group', () => {
    expect(hasUserAllowedGroup(['a'], [{ type: 'memberOf', vals: ['CN=a,DC=example,DC=com'] }])).toEqual(Right(undefined));
    expect(hasUserAllowedGroup(['a', 'b', 'c'], [{ type: 'memberOf', vals: ['CN=b,DC=example,DC=com'] }])).toEqual(Right(undefined));
    expect(
      hasUserAllowedGroup(
        ['a', 'b', 'c'],
        [
          { type: 'memberOf', vals: ['CN=a,DC=example,DC=com'] },
          { type: 'memberOf', vals: ['CN=b,DC=example,DC=com'] },
          { type: 'memberOf', vals: ['CN=c,DC=example,DC=com'] },
        ],
      ),
    ).toEqual(Right(undefined));
  });
});
