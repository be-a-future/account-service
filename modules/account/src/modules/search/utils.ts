import { applyOperationName } from '@bafx/logger';
import { either, Left, Maybe, Right } from '@bafx/utils';
import { Attributes, IContext, ILdapOptions } from '../../interfaces';
import { IPostProcess } from '../postProcess/interfaces';
import { doPostProcess } from '../postProcess/postProcess';

export const search = async (context: IContext, options: ILdapOptions, postProcess?: IPostProcess): Promise<Maybe<Attributes[]>> => {
  const log = applyOperationName('search', context.loggerWithTraceId);
  if (!options.filter) {
    log.error('Search failed, incomplete params', new Error(JSON.stringify(options)));
    return Left(new Error(`incomplete params: ${JSON.stringify(options)}`));
  }

  return either(
    Left,
    (result) => {
      return Right(result.map((attributes) => (postProcess ? doPostProcess(context.loggerWithTraceId, attributes, postProcess) : attributes)));
    },
    await context.ldapSdk.search<Attributes>(context.loggerWithTraceId, options),
  );
};
