import { queryField } from 'nexus';
import { withLogger } from '../../logger';

export const Health = queryField('health', {
  type: 'Boolean',
  resolve: withLogger('Health', async (parent, args, context, logger) => {
    logger.info('Health check');
    return true;
  }),
});
