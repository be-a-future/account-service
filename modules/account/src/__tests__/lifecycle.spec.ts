import { EventEmitter } from 'events';
import { registerShutdown } from '../lifecycle';

const flush = () => new Promise((resolve) => setImmediate(resolve));

afterEach(() => jest.useRealTimers());

describe('shutdown signal ownership', () => {
  it('removes its own listeners without removing listeners owned by others', () => {
    const signals = new EventEmitter();
    const existing = jest.fn();
    signals.on('SIGTERM', existing);
    const stop = jest.fn().mockResolvedValue(undefined);
    const dispose = registerShutdown(stop, { signals, exit: jest.fn() });
    expect(signals.listenerCount('SIGTERM')).toBe(2);
    expect(signals.listenerCount('SIGINT')).toBe(1);
    dispose();
    expect(signals.listeners('SIGTERM')).toEqual([existing]);
    expect(signals.listenerCount('SIGINT')).toBe(0);
    expect(stop).not.toHaveBeenCalled();
  });

  it('handles repeated signals with one stop and removes both listeners', async () => {
    const signals = new EventEmitter();
    const stop = jest.fn().mockResolvedValue(undefined);
    const exit = jest.fn();
    registerShutdown(stop, { signals, exit });
    signals.emit('SIGTERM');
    signals.emit('SIGINT');
    await flush();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
    expect(signals.listenerCount('SIGTERM')).toBe(0);
    expect(signals.listenerCount('SIGINT')).toBe(0);
  });

  it('reports shutdown failures and exits unsuccessfully', async () => {
    const signals = new EventEmitter();
    const error = new Error('stop failed');
    const exit = jest.fn();
    const report = jest.fn();
    registerShutdown(() => Promise.reject(error), { signals, exit, report });
    signals.emit('SIGINT');
    await flush();
    expect(report).toHaveBeenCalledWith('Account shutdown failed', error);
    expect(exit).toHaveBeenCalledWith(1);
    expect(signals.listenerCount('SIGTERM')).toBe(0);
  });

  it('bounds a shutdown that never finishes', async () => {
    jest.useFakeTimers();
    const signals = new EventEmitter();
    const exit = jest.fn();
    const report = jest.fn();
    registerShutdown(() => new Promise(() => undefined), { signals, exit, report, timeoutMs: 25 });
    signals.emit('SIGTERM');
    await Promise.resolve();
    jest.advanceTimersByTime(25);
    expect(report).toHaveBeenCalledWith('Account shutdown timed out');
    expect(exit).toHaveBeenCalledWith(1);
    expect(signals.listenerCount('SIGTERM')).toBe(0);
  });
});
