import { IAccountError } from './types';

const errorList: Omit<IAccountError, 'type'>[] = [
  { key: 'data 525', message: 'user not found', messageLocal: 'Uživatel nenalezen' },
  { key: 'data 52e', message: 'invalid credentials', messageLocal: 'Špatné přihlašovací údaje' },
  { key: 'data 530', message: 'not permitted to logon at this time', messageLocal: 'Přihlášení není v této době povoleno' },
  { key: 'data 531', message: 'not permitted to logon at this workstation', messageLocal: 'Přihlášení z tohoto zařízení není povoleno' },
  { key: 'data 532', message: 'password expired', messageLocal: 'Platnost hesla vypršela' },
  { key: 'data 533', message: 'account disabled', messageLocal: 'Uživatelský účet je zakázán' },
  { key: 'data 701', message: 'account expired', messageLocal: 'Uživatelský účet expiroval' },
  { key: 'data 773', message: 'user must reset password', messageLocal: 'Uživatel musí změnit heslo' },
  { key: 'data 775', message: 'user account locked', messageLocal: 'Uživatelský účet zamčen' },
  { key: 'data 3', message: 'ldap time exceeded', messageLocal: 'Vypršel časový limit požadavku' },
  { key: 'data 4', message: 'size limit exceeded', messageLocal: 'Vyhledávání se nezdařilo' },
  { key: 'data 32', message: 'no such object', messageLocal: 'Uživatel nebyl nalezen' },
  { key: 'data 52f', message: 'not allowed to login', messageLocal: 'Přihlášení není povoleno pro tento uživatelský účet' },
  { key: 'not-in-allowed-groups', message: 'not in allowed groups', messageLocal: 'Uživatel není v povolených skupinách' },
];

const getLdapDataKey = (errorMessage: string): string => {
  const begin = errorMessage.search('data');
  if (begin > -1) {
    return errorMessage.substring(begin, begin + 8);
  }
  return errorMessage;
};

export const getErrorMessageLDAP = (ldapError: string): IAccountError | null => {
  const ldapDataKey = getLdapDataKey(ldapError);

  const key = errorList.findIndex((error) => error.key === ldapDataKey || error.key === ldapError);

  return key === -1 ? null : errorList[key];
};

export const toAccountError = (error: Error, defaultMessageLocal: string): IAccountError => {
  const customError = getErrorMessageLDAP(error.message);

  if (customError) {
    return customError;
  }

  return { key: 'data', message: error.message, messageLocal: defaultMessageLocal };
};

const has =
  <T extends object>(object: T) =>
  (key: string) =>
    object.hasOwnProperty(key);

export const isAccountError = <T extends object>(data: T | IAccountError): data is IAccountError => {
  const hasKey = has(data);
  return hasKey('message') && hasKey('messageLocal') && hasKey('key');
};
