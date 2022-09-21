import { serverConfigMock, user } from '../mocks';
import { getUsersAndGroups } from '../tools';

describe('getUsersAndGroups', () => {
  describe('with user config in env', () => {
    it('should return {}', () => {
      expect(getUsersAndGroups({ ...serverConfigMock, ldapUsers: undefined })).toEqual({});
    });

    it('should return xx when wrong config used', () => {
      expect(getUsersAndGroups({ ...serverConfigMock, ldapUsers: 'xx' })).toEqual({});
    });

    it('only users', () => {
      expect(getUsersAndGroups({ ...serverConfigMock, ldapUsers: JSON.stringify([user]) })).toEqual({
        users: [
          {
            displayName: 'SNOW John',
            distinguishedName: 'CN=John Snow, CN=Users, DC=example, DC=com',
            givenName: 'John',
            mail: 'joe@email',
            memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
            password: 'password',
            sn: 'Snow',
            telephoneNumber: '123456789',
            userPrincipalName: 'user@example.com',
            username: 'user',
          },
        ],
      });
    });

    it('ony groups', () => {
      expect(getUsersAndGroups({ ...serverConfigMock, ldapUsers: JSON.stringify({ groups: ['CN=xx'] }) })).toEqual({ groups: ['CN=xx'] });
    });

    it('both groups and users', () => {
      expect(getUsersAndGroups({ ...serverConfigMock, ldapUsers: JSON.stringify({ users: [user], groups: ['CN=xx'] }) })).toMatchObject({
        users: [{ displayName: 'SNOW John' }],
        groups: ['CN=xx'],
      });
    });
  });

  describe('with file config', () => {
    it('should return {} when undefined', () => {
      expect(getUsersAndGroups({ ...serverConfigMock, usersConfigFile: undefined, ldapUsers: undefined })).toEqual({});
    });

    it('should return {} when file env is wrong', () => {
      expect(getUsersAndGroups({ ...serverConfigMock, usersConfigFile: '', ldapUsers: undefined })).toEqual({});
    });

    it('file env success', () => {
      expect(getUsersAndGroups({ ...serverConfigMock, usersConfigFile: __dirname + '/__mocks__/mockUsersGroups.json' })).toEqual({
        groups: [
          {
            children: [
              {
                name: 'CN=Local-Admins,CN=Groups,CN=example,CN=com',
              },
            ],
            name: 'CN=Admins,CN=Groups,CN=example,CN=com',
          },
          {
            name: 'CN=Audit,CN=Groups,CN=example,CN=com',
          },
          {
            name: 'CN=Marketing,CN=Groups,CN=example,CN=com',
          },
          {
            name: 'CN=All,CN=Groups,CN=example,CN=com',
          },
        ],
        users: [
          {
            displayName: 'SNOW John',
            distinguishedName: 'CN=John Snow, CN=Users, DC=example, DC=com',
            givenName: 'John',
            mail: 'joe@email',
            memberOf: ['CN=Admins,CN=Groups,DC=example,DC=com', 'CN=Audit,CN=Groups,DC=example,DC=com'],
            password: 'password',
            sn: 'Snow',
            telephoneNumber: '123456789',
            userPrincipalName: 'user@example.com',
            username: 'user',
          },
          {
            displayName: 'STARK Arya',
            givenName: 'Arya',
            mail: 'arya.stark@example.com',
            memberOf: ['CN=Marketing,OU=Groups,DC=example,DC=com', 'CN=All,OU=Groups,DC=example,DC=com'],
            password: 'password',
            sn: 'Stark',
            telephoneNumber: '456789123',
            userPrincipalName: 'arya@example.com',
            username: 'arya',
          },
        ],
      });
    });
  });
});
