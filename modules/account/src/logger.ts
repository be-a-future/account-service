import { applyTraceIdAndCorrelationId, generateTraceId, ILogger, ILoggerWithTraceIdAndCorrelationId } from '@bafx/logger';
import { Request } from 'express';

export const getRequestLogger = (logger: ILogger, request: Pick<Request, 'get'>): ILoggerWithTraceIdAndCorrelationId =>
  applyTraceIdAndCorrelationId(request.get('X-Trace-Id') || generateTraceId(), request.get('X-Correlation-Id') || generateTraceId(), logger);
