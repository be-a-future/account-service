import { getSearchQueryAttributes } from '../getSearchQueryAttributes';
import { searchResultInfoMock } from './__mocks__/searchResultInfo';

describe('getSearchQueryAttributes', () => {
  it('should return undefined when null in attributes', () => {
    expect(getSearchQueryAttributes(searchResultInfoMock(null as any) as any)).toEqual(undefined);
  });

  it('should return undefined when undefined in attributes', () => {
    expect(getSearchQueryAttributes(searchResultInfoMock(undefined) as any)).toEqual(undefined);
  });

  it('should return [] when [] in attributes', () => {
    expect(getSearchQueryAttributes(searchResultInfoMock([]) as any)).toEqual([]);
  });

  it('should return attributes requested', () => {
    expect(getSearchQueryAttributes(searchResultInfoMock(['displayName', 'username']) as any)).toEqual(['displayName', 'username']);
  });
});
