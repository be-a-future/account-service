import { either, isLeft, Left, Maybe, Right, tryCatch } from '@bafx/utils';
import { IContext } from '../../interfaces';
import { notEmpty } from '../../utils';
import { IPostProcess } from '../postProcess/interfaces';
import { beautifyGroup, doPostProcess } from '../postProcess/postProcess';

export const getGroup = async (context: IContext, group: string): Promise<Maybe<string[]>> =>
  either(
    Left,
    ([result]) => {
      if (result?.memberOf?.length > 0) {
        return Right(result.memberOf);
      }

      return Right([group]);
    },
    await context.ldapSdk.search<{ memberOf: string[] }>(context.loggerWithTraceId, {
      filter: '(&(objectcategory=group)(CN=' + beautifyGroup(group) + '))',
      scope: 'sub',
      attributes: ['memberOf'],
    }),
  );

const resolveGroups = async (context: IContext, groups: string[]): Promise<Maybe<Maybe<string[]>[]>> =>
  tryCatch(async () => await Promise.all(groups.map(async (group) => await getGroup(context, group))));

export const getUserGroups = async (context: IContext, groups?: string[], postProcess?: IPostProcess): Promise<Maybe<string[]>> =>
  either(
    Left,
    (result) => {
      const isLeftPromise = result.find(isLeft);
      if (isLeftPromise) {
        return isLeftPromise;
      }

      return Right(
        result
          .reduce<string[]>(
            (acc, curr: any) => [...acc, ...(postProcess ? doPostProcess(context.loggerWithTraceId, { memberOf: curr.value }, postProcess).memberOf : curr.value)],
            [],
          )
          .filter(notEmpty),
      );
    },
    await resolveGroups(context, groups || []),
  );
