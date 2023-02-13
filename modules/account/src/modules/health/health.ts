import { applyFunctionName } from '@falsy/logger';
import { queryField } from 'nexus';
import { IContext } from '../../interfaces';

export const Health = queryField('health', {
  type: 'Boolean',
  resolve: async (parent, args, context: IContext) => {
    const logger = applyFunctionName('Health', context.loggerWithTraceId);
    logger.info('Health check');
    return true;
  },
});
