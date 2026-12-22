import { readConfig } from './config';
import { registerShutdown } from './lifecycle';
import server from './server';

export const main = async (): Promise<void> => {
  if (process.env.NODE_ENV === 'development') {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const result = require('dotenv').config();
    if (result.error) {
      console.error('dotenv error', result.error);
    }
    console.info('running in DEV environment');
  }

  const application = server(readConfig());
  const dispose = registerShutdown(async () => {
    await (await application).stop();
  });
  try {
    await application;
  } catch (error) {
    dispose();
    throw error;
  }
};

if (require.main === module) {
  void main().catch((error) => {
    const details = error instanceof Error ? error.stack ?? error.message : String(error);
    process.stderr.write(`Account startup failed: ${details}\n`, () => process.exit(1));
  });
}
