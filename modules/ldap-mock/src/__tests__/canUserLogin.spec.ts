import { Left, Right } from 'fputils';
import { IUser } from '../interfaces';
import { canUserLogin } from '../tools';

describe('canUserLogin', () => {
  const user: IUser = {
    username: 'joe',
    password: 'password',
    sn: 'doe',
    mail: 'j@d.com',
    givenName: 'Joe',
    memberOf: [],
    userPrincipalName: 'joe@d.com',
    accountExpired: false,
    accountLocked: false,
    accountDisabled: false,
    passwordExpired: false,
    logonHours: false,
    pwdReset: false,
    logonWorkstation: false,
  };

  it('should return account expired ldap error', () => {
    expect(canUserLogin({ ...user, accountExpired: true })).toEqual(Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 701, v893'));
  });

  it('should return account locked ldap error', () => {
    expect(canUserLogin({ ...user, accountLocked: true })).toEqual(Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 775, v893'));
  });

  it('should return account disabled ldap error', () => {
    expect(canUserLogin({ ...user, accountDisabled: true })).toEqual(Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 533, v893'));
  });

  it('should return password expired ldap error', () => {
    expect(canUserLogin({ ...user, passwordExpired: true })).toEqual(Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 532, v893'));
  });

  it('should return logon hours ldap error', () => {
    expect(canUserLogin({ ...user, logonHours: true })).toEqual(Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 530, v893'));
  });

  it('should return password must be reset ldap error', () => {
    expect(canUserLogin({ ...user, pwdReset: true })).toEqual(Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 773, v893'));
  });

  it('should return logon on this workstation ldap error', () => {
    expect(canUserLogin({ ...user, logonWorkstation: true })).toEqual(Left('80090308: LdapErr: DSID-0C09030B, comment: AcceptSecurityContext error, data 531, v893'));
  });

  it('should return Right when no disabling attributes specified', () => {
    expect(
      canUserLogin({
        username: 'joe',
        password: 'password',
        sn: 'doe',
        mail: 'j@d.com',
        givenName: 'Joe',
        memberOf: [],
        userPrincipalName: 'joe@d.com',
      }),
    ).toEqual(Right(null));
  });

  it('should return Right when user is not disabled', () => {
    expect(canUserLogin(user)).toEqual(Right(null));
  });
});
