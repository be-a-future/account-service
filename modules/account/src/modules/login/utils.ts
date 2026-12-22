import { head, Optional } from '@bafx/utils';
import { IUser } from '../../interfaces';

const isMemberOf = (key: string): boolean => key === 'memberOf';
const isMemberUid = (key: string): boolean => key === 'memberUid';
const getAttribute = (key: string, attribute: string[]): Optional<string | string[]> => {
  if (isMemberOf(key) || isMemberUid(key)) {
    return attribute;
  }

  return head(attribute);
};

export const mapAttributes = (attributes: object): IUser['attributes'] =>
  Object.entries(attributes).reduce((all, [key, attribute]) => {
    if (Array.isArray(attribute)) {
      return { ...all, [key]: getAttribute(key, attribute) };
    }
    return { ...all, [key]: attribute };
  }, {});
