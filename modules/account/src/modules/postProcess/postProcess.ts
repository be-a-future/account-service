import { applyOperationName, ILoggerWithTraceIdAndCorrelationId } from '@bafx/logger';
import { Attributes } from '../../interfaces';
import { notEmpty } from '../../utils';
import { IPostProcess } from './interfaces';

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

export const getGroups = (logger: ILoggerWithTraceIdAndCorrelationId, values: string[]): string[] => {
  try {
    return values.map(beautifyGroup).filter(notEmpty);
  } catch (error) {
    applyOperationName('getGroups', logger).error('ldap get groups', error);
    return [];
  }
};

export const doPostProcess = (logger: ILoggerWithTraceIdAndCorrelationId, attributes: Attributes, postProcess: IPostProcess): Attributes => {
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
