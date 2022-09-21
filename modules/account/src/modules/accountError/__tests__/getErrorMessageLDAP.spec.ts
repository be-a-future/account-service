import { getErrorMessageLDAP } from '../tools';

describe('getErrorMessageLDAP', () => {
  it('data 525', () => {
    expect(getErrorMessageLDAP('data 525')).toMatchObject({ key: 'data 525', message: 'user not found', messageLocal: 'Uživatel nenalezen' });
  });
  it('data 525', () => {
    expect(getErrorMessageLDAP('data 52e')).toMatchObject({ key: 'data 52e', message: 'invalid credentials', messageLocal: 'Špatné přihlašovací údaje' });
  });
  it('data 530', () => {
    expect(getErrorMessageLDAP('data 530')).toMatchObject({
      key: 'data 530',
      message: 'not permitted to logon at this time',
      messageLocal: 'Přihlášení není v této době povoleno',
    });
  });
  it('data 531', () => {
    expect(getErrorMessageLDAP('data 531')).toMatchObject({
      key: 'data 531',
      message: 'not permitted to logon at this workstation',
      messageLocal: 'Přihlášení z tohoto zařízení není povoleno',
    });
  });
  it('data 532', () => {
    expect(getErrorMessageLDAP('data 532')).toMatchObject({ key: 'data 532', message: 'password expired', messageLocal: 'Platnost hesla vypršela' });
  });
  it('data 533', () => {
    expect(getErrorMessageLDAP('data 533')).toMatchObject({ key: 'data 533', message: 'account disabled', messageLocal: 'Uživatelský účet je zakázán' });
  });
  it('data 701', () => {
    expect(getErrorMessageLDAP('data 701')).toMatchObject({ key: 'data 701', message: 'account expired', messageLocal: 'Uživatelský účet expiroval' });
  });
  it('data 773', () => {
    expect(getErrorMessageLDAP('data 773')).toMatchObject({ key: 'data 773', message: 'user must reset password', messageLocal: 'Uživatel musí změnit heslo' });
  });
  it('data 775', () => {
    expect(getErrorMessageLDAP('data 775')).toMatchObject({ key: 'data 775', message: 'user account locked', messageLocal: 'Uživatelský účet zamčen' });
  });
  it('null', () => {
    expect(getErrorMessageLDAP('data')).toEqual(null);
  });
  it('unknown error format', () => {
    expect(getErrorMessageLDAP('something random')).toEqual(null);
  });
  it('not specified in error list', () => {
    expect(getErrorMessageLDAP('data 666')).toEqual(null);
  });

  it('should return custom ldap group error', () => {
    expect(getErrorMessageLDAP('not-in-allowed-groups')).toEqual({
      key: 'not-in-allowed-groups',
      message: 'not in allowed groups',
      messageLocal: 'Uživatel není v povolených skupinách',
    });
  });
});
