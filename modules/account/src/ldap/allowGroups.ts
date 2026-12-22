import { head, Left, Maybe, Optional, pipe, Right } from '@bafx/utils';
import { AttributeJson } from 'ldapjs';
import { IConfig, IUser } from '../interfaces';
import { beautifyGroup } from '../modules/postProcess/postProcess';
import { notEmpty } from '../utils';

const isEmpty = <TValue>(value: TValue | null | undefined): value is null | undefined => value === null || value === undefined;
const isUser = (value: IUser | AttributeJson[]): value is IUser => value.hasOwnProperty('username');
const isAdmin = (value: IUser | AttributeJson[]): boolean => isUser(value) && !!value.isAdmin;

const filterMemberOfAttribute = (attributes: AttributeJson[]): AttributeJson[] => attributes.filter((attribute) => attribute.type === 'memberOf').filter(notEmpty);
const getAttributeValue = (attribute: Optional<AttributeJson>): Optional<AttributeJson['vals']> => attribute?.vals;
const beautify = (memberOfArray: Optional<AttributeJson['vals']>) => (memberOfArray || []).map(beautifyGroup).filter(notEmpty);
const getGroupsAttribute = (attributes: AttributeJson[]): string[] => pipe(filterMemberOfAttribute(attributes), head, getAttributeValue, beautify);

const getUserGroups = (user: IUser | AttributeJson[]): string[] => (isUser(user) ? user.attributes?.memberOf || [] : getGroupsAttribute(user));
const areGroupsInAllowList = (allowedGroupList: string[], userGroups: string[]): boolean => allowedGroupList.findIndex((allowedGroup) => userGroups.includes(allowedGroup)) >= 0;

export const hasUserAllowedGroup = (allowedGroups: IConfig['groupsAllowList'], user: IUser | AttributeJson[]): Maybe<void> => {
  if (isEmpty(allowedGroups) || isAdmin(user)) {
    return Right(undefined);
  }
  const userGroups = getUserGroups(user);

  return areGroupsInAllowList(allowedGroups, userGroups) ? Right(undefined) : Left(new Error('not-in-allowed-groups'));
};
