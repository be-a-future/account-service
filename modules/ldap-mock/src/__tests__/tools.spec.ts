import { findGroup, parseGroupName } from '../tools';

describe('tools', () => {
  describe('parseGroupName', () => {
    it('should return same', () => {
      expect(parseGroupName('x')).toEqual('x');
    });
  });

  it('should return parsed from DN to nice name', () => {
    expect(parseGroupName('CN=Admins,CN=Groups,CN=example,CN=com')).toEqual('CN=Admins');
  });

  it('should return parsed lowercase', () => {
    expect(parseGroupName('cn=admins,CN=Groups,CN=example,CN=com')).toEqual('cn=admins');
  });

  describe('findGroup', () => {
    it('should return undefined when no groups defined', () => {
      expect(findGroup('a')).toEqual(undefined);
    });
    it('should return undefined when group not found', () => {
      expect(findGroup('a', [{ name: 'b' }])).toEqual(undefined);
    });

    it('should find and return correct group', () => {
      expect(findGroup('x', [{ name: 'x' }, { name: 'y' }])).toEqual({ name: 'x' });
    });

    it('should return correct group despite case differences', () => {
      expect(findGroup('X', [{ name: 'x' }])).toEqual({ name: 'x' });
    });
  });
});
