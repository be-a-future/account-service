import { ChildProcessWithoutNullStreams, execFile, spawn } from 'child_process';
import { once } from 'events';
import { mkdtemp, readdir, rm, symlink } from 'fs/promises';
import { AddressInfo, createServer } from 'net';
import fetch from 'node-fetch';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { createInterface } from 'readline';
import { promisify } from 'util';
import { close as closeSocketServer, unavailableLdapUrl } from './ldapSockets';
import { startupEnvironment } from './startupEnvironment';

const exec = promisify(execFile);
const moduleDirectory = resolve(__dirname, '..');
const readyPort = (child: ChildProcessWithoutNullStreams): Promise<number> =>
  new Promise((resolve, reject) => {
    const output = createInterface({ input: child.stdout });
    const cleanup = () => {
      clearTimeout(deadline);
      output.close();
      child.removeListener('error', failed);
      child.removeListener('exit', exited);
    };
    const failed = (error: Error) => {
      cleanup();
      reject(error);
    };
    const exited = (code: number | null) => failed(new Error(`Production server exited before startup: ${code}`));
    const deadline = setTimeout(() => failed(new Error('Production server did not report readiness')), 5000);
    output.on('line', (line) => {
      const match = /Server started on http:\/\/localhost:(\d+)/.exec(line);
      if (match) {
        cleanup();
        resolve(Number(match[1]));
      }
    });
    child.once('error', failed);
    child.once('exit', exited);
  });

const stopProduction = async (child: ChildProcessWithoutNullStreams, signal: NodeJS.Signals) => {
  const exited = once(child, 'exit');
  const deadline = setTimeout(() => child.kill('SIGKILL'), 3000);
  try {
    child.kill(signal);
    return await exited;
  } finally {
    clearTimeout(deadline);
  }
};

const killProduction = async (child: ChildProcessWithoutNullStreams) => {
  if (child.pid && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    child.kill('SIGKILL');
    await exited;
  }
};

const temporaryDirectory = mkdtemp(join(tmpdir(), 'account-production-'));

// Compile to a fresh directory so stale development artifacts cannot hide build problems.
const compiledApplication = async () => {
  const directory = await temporaryDirectory;
  const buildDirectory = join(directory, 'build');
  const compilation = await exec(process.execPath, [
    require.resolve('typescript/bin/tsc'),
    '-p',
    join(moduleDirectory, 'tsconfig.json'),
    '--outDir',
    buildDirectory,
    '--listFiles',
  ]);
  await symlink(resolve(moduleDirectory, '../../node_modules'), join(directory, 'node_modules'), 'dir');
  return {
    directory,
    buildDirectory,
    inputs: compilation.stdout,
    environment: { ...startupEnvironment, NODE_ENV: 'production', PORT: '0', LDAP_URL: await unavailableLdapUrl(), LOGGER_DIR_NAME: directory, LOGGER_ENABLE_CONSOLE_LOG: 'true' },
    entryPoint: join(buildDirectory, 'index.js'),
  };
};

const application = compiledApplication();

beforeAll(async () => {
  await application;
}, 30000);

afterAll(async () => {
  await rm(await temporaryDirectory, { recursive: true, force: true });
});

describe('compiled production startup', () => {
  it('excludes test helpers and Jest types from production build inputs', async () => {
    const app = await application;
    expect(app.inputs).not.toContain('test/helpers.ts');
    expect(app.inputs).not.toContain('testHelpers.ts');
    expect(app.inputs).not.toContain('/__tests__/');
    expect(app.inputs).not.toContain('/@types/jest/');
    expect(app.inputs).not.toContain('/modules/ldap-mock/');
    expect(await readdir(app.buildDirectory)).not.toContain('testHelpers.js');
  });

  it('serves REST and GraphQL health checks with LDAP unavailable and shuts down cleanly', async () => {
    const app = await application;
    const child = spawn(process.execPath, [app.entryPoint], { cwd: app.directory, env: app.environment });
    try {
      const port = await readyPort(child);
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: 'ok' });
      const readiness = await fetch(`http://127.0.0.1:${port}/ready`);
      expect(readiness.status).toBe(503);
      const graphql = await fetch(`http://127.0.0.1:${port}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: '{ health }' }),
      });
      expect(graphql.status).toBe(200);
      expect(await graphql.json()).toEqual({ data: { health: true } });
      expect(await stopProduction(child, 'SIGTERM')).toEqual([0, null]);
    } finally {
      await killProduction(child);
    }
  }, 15000);

  it('shuts down cleanly on SIGINT as well as SIGTERM', async () => {
    const app = await application;
    const child = spawn(process.execPath, [app.entryPoint], { cwd: app.directory, env: app.environment });
    try {
      await readyPort(child);
      expect(await stopProduction(child, 'SIGINT')).toEqual([0, null]);
    } finally {
      await killProduction(child);
    }
  }, 15000);

  it('fails before listening when production configuration is missing', async () => {
    const app = await application;
    await expect(exec(process.execPath, [app.entryPoint], { cwd: app.directory, env: { ...app.environment, AUTH_TOKEN_SECRET: undefined }, timeout: 5000 })).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/Invalid environment configuration[\s\S]*AUTH_TOKEN_SECRET/),
    });
  });

  it('rejects insecure cross-site cookies in the compiled entry point', async () => {
    const app = await application;
    await expect(
      exec(process.execPath, [app.entryPoint], {
        cwd: app.directory,
        env: { ...app.environment, REFRESH_TOKEN_COOKIE_SAME_SITE: 'none', REFRESH_TOKEN_COOKIE_SECURE: 'false' },
        timeout: 5000,
      }),
    ).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining('SameSite=None require Secure=true') });
  });

  it('rejects malformed numbers in the compiled entry point', async () => {
    const app = await application;
    await expect(exec(process.execPath, [app.entryPoint], { cwd: app.directory, env: { ...app.environment, PORT: '3000junk' }, timeout: 5000 })).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/Invalid environment configuration[\s\S]*PORT/),
    });
  });

  it('reports an occupied HTTP port as an explicit startup failure', async () => {
    const app = await application;
    const occupied = createServer();
    await new Promise<void>((resolve) => occupied.listen(0, resolve));
    const port = String((occupied.address() as AddressInfo).port);
    try {
      const result = await exec(process.execPath, [app.entryPoint], { cwd: app.directory, env: { ...app.environment, PORT: port }, timeout: 5000 }).catch((error) => ({
        code: error.code,
        stderr: error.stderr,
      }));
      expect(result).toMatchObject({ code: 1, stderr: expect.stringContaining('Account startup failed') });
      expect(result.stderr).toContain('EADDRINUSE');
    } finally {
      await closeSocketServer(occupied);
    }
  });

  it('rejects invalid token expiration before production startup', async () => {
    const app = await application;
    await expect(exec(process.execPath, [app.entryPoint], { cwd: app.directory, env: { ...app.environment, AUTH_TOKEN_EXPIRES_IN: '0s' }, timeout: 5000 })).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining('AUTH_TOKEN_EXPIRES_IN'),
    });
  });
});
