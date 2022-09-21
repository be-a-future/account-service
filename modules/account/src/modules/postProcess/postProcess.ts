import { head } from 'fputils';
import { ILoggerWithTraceId } from 'logger';
import { Attributes } from '../../interfaces';
import { notEmpty } from '../../utils';
import { IPostProcess } from './interfaces';

const isMemberOf = (key: string): boolean => key === 'memberOf';
const getAttribute = (key: string, attribute: string[]): string | string[] => (isMemberOf(key) ? attribute : (head(attribute) as string));

export const mapAttributes = (attributes: object) =>
  Object.entries(attributes).reduce((all, [key, attribute]) => {
    try {
      if (Array.isArray(attribute)) {
        return { ...all, [key]: getAttribute(key, attribute) };
      }
      return { ...all, [key]: attribute };
    } catch (e) {
      return all;
    }
  }, {});

export const contains =
  (property: string) =>
  (arr: string): boolean =>
    arr.indexOf(property) !== -1;

export const beautifyGroup = (group: string) => {
  const cn = group.split(',').find((group) => {
    const [name] = group.split('=');
    return name.toUpperCase() === 'CN';
  });

  if (cn) {
    const [_, value] = cn.split('=');
    return value;
  }
  return undefined;
};

export const getGroups = (logger: ILoggerWithTraceId, values: string[]): string[] => {
  try {
    return values.map(beautifyGroup).filter(notEmpty);
  } catch (error) {
    logger.error('getGroups', 'ldap get groups', error);
    return [];
  }
};

const replaceAttributes = (logger: ILoggerWithTraceId, postProcess: IPostProcess, attributes: Attributes) => {
  let result = attributes;
  if (postProcess?.memberOf && attributes.memberOf) {
    const { filter, beautify } = postProcess.memberOf;
    if (filter) {
      result = { ...result, memberOf: result.memberOf.filter(contains(filter)) };
    }
    if (beautify) {
      result = { ...result, memberOf: getGroups(logger, result.memberOf) };
    }
  }
  return result;
};

export const doPostProcess = (logger: ILoggerWithTraceId, attributes: Attributes, postProcess?: IPostProcess): Attributes => {
  let result = attributes;
  if (postProcess) {
    result = replaceAttributes(logger, postProcess, result);
  }
  return mapAttributes(result);
};
