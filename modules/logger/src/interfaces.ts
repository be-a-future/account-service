import { Optional } from 'fputils';

export type ILogFinal = (message: string) => void;

export type ILogWithTraceId = {
  (functionName: string): ILogFinal;
  (functionName: string, message: string): void;
};

export type ILog = {
  (traceId: Optional<string>, user: string, data: Optional<object | string>, message: string): void;
  (traceId: Optional<string>, functionName: string, message: string): void;
  (traceId: Optional<string>, functionName: string): ILogFinal;
  (traceId: Optional<string>): ILogWithTraceId;
};

export type ILogErrorFinal = (message: string, error: Error) => void;

export type ILogErrorWithTraceId = {
  (functionName: string, message: string, error: Error): void;
  (functionName: string): ILogErrorFinal;
};

export type ILogError = {
  (traceId: Optional<string>, functionName: string, message: string, error: Error): void;
  (traceId: Optional<string>, functionName: string): ILogErrorFinal;
  (traceId: Optional<string>): ILogErrorWithTraceId;
};

export interface ILogger {
  debug: ILog;
  warn: ILog;
  info: ILog;
  error: ILogError;
}

export interface ILoggerWithTraceId {
  debug: ILogWithTraceId;
  warn: ILogWithTraceId;
  info: ILogWithTraceId;
  error: ILogErrorWithTraceId;
  traceId: string;
}

export interface ILoggerWithTraceIdAndFunctionName {
  debug: ILogFinal;
  warn: ILogFinal;
  info: ILogFinal;
  error: ILogErrorFinal;
  traceId: string;
  functionName: string;
}

export interface IConfig {
  hostname: string;
  serviceName: string;
  level?: string;
  buildVersion?: string;
}
