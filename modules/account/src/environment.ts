import { getEnvironmentVariables } from 'environment-setup';

export const getEnvironment = (environmentData?: NodeJS.ProcessEnv) => {
  const env = getEnvironmentVariables(environmentData);

  function string(name: string): string | undefined;
  function string<T extends string>(name: string, options: { oneOf: readonly T[] }): T | undefined;
  function string(name: string, options?: { oneOf: readonly string[] }): string | undefined {
    const value = env.string(name);
    if (value === undefined || !options) {
      return value;
    }
    if (!options.oneOf.includes(value)) {
      throw new Error(`${name} must be one of: ${options.oneOf.join(', ')}`);
    }
    return value;
  }

  function stringRequired(name: string): string;
  function stringRequired<T extends string>(name: string, options: { oneOf: readonly T[] }): T;
  function stringRequired(name: string, options?: { oneOf: readonly string[] }): string {
    if (options) {
      string(name, options);
    }
    return env.stringRequired(name);
  }

  return { ...env, string, stringRequired };
};
