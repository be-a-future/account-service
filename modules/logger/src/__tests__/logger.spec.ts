import { compose } from 'fputils';
import { EOL } from 'os';
import { applyFunctionName, applyTraceId, defaultUUID, generateTraceId, getLogger } from '../index';

const padTo2Digits = (num: number) => num.toString().padStart(2, '0');
const today = (): string => {
  const date = new Date();
  return [date.getFullYear(), padTo2Digits(date.getUTCMonth() + 1), padTo2Digits(date.getUTCDate())].join('-');
};

const readLog = async (): Promise<string[]> => {
  return ['?']
};

// TODO - fix, add tests
xdescribe('logger', () => {
  const logger = () =>
    getLogger({
      level: 'info',
      serviceName: 'test-app',
      hostname: 'hostname',
    });
  it('logs something', async () => {
    logger().info('trace2', 'fn2', 'mess2');

    const [timestamp, ...rest] = await readLog();
    expect(timestamp).toEqual(expect.stringContaining(today()));
    expect(rest).toEqual(['test', 'hostname', '0', 'trace2', 'test-app', 'info', 'fn2', `mess2${EOL}`]);
  });

  it('logs default traceId', async () => {
    logger().info(undefined, 'function-2', 'my message');

    const [_, ...rest] = await readLog();
    expect(rest[3]).toEqual('00000000-0000-0000-0000-000000000000');
  });

  it('logs error', async () => {
    logger().error('tr1', 'function-2', 'my message', { message: 'System threw error' } as any);

    const [_, ...rest] = await readLog();
    expect(rest).toEqual(['test', 'hostname', '0', 'tr1', 'test-app', 'error', 'function-2', `my message [System threw error]${EOL}`]);
  });

  it('omits error message when error.message is not defined.', async () => {
    logger().error('tr1', 'function-2', 'my message', { prop: 'No message here' } as any);

    const [_, ...rest] = await readLog();
    expect(rest).toEqual(['test', 'hostname', '0', 'tr1', 'test-app', 'error', 'function-2', `my message []${EOL}`]);
  });

  it('logs composed', async () => {
    compose(applyFunctionName('fn2'), applyTraceId('tr2'))(logger()).info('message 2');
    const [_, ...rest] = await readLog();
    expect(rest).toEqual(['test', 'hostname', '0', 'tr2', 'test-app', 'info', 'fn2', `message 2${EOL}`]);
  });

  it('logs unwanted object', async () => {
    logger().info('tr5', 'function-2', `some object: ${{ id: 15 }}`);

    const [_, ...rest] = await readLog();
    expect(rest[7]).toEqual(`some object: [object Object]${EOL}`);
  });

  it('logs with generated traceId', async () => {
    logger().info(generateTraceId(), 'function-2', `some object: ${{ id: 15 }}`);

    const [_, ...rest] = await readLog();
    expect(rest[1]).toBeTruthy();
    expect(rest[1]).not.toEqual(defaultUUID());
  });
});
