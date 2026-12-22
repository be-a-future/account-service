import { readConfig } from '../src/config';
import { startupEnvironment } from './startupEnvironment';

export const configErrorReport = (overrides: NodeJS.ProcessEnv): string => {
  const exited = new Error('Intercepted process.exit');
  const output = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const exit = jest.spyOn(process, 'exit').mockImplementation(() => {
    throw exited;
  });
  try {
    expect(() => readConfig({ ...startupEnvironment, ...overrides })).toThrow(exited);
    expect(exit).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(1);
    expect(output).toHaveBeenCalledTimes(1);
    expect(output).toHaveBeenCalledWith(expect.any(String));
    return output.mock.calls[0][0] as string;
  } finally {
    exit.mockRestore();
    output.mockRestore();
  }
};
