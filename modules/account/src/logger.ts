import {
  applyOperationName,
  applyTraceIdAndCorrelationId,
  generateTraceId,
  ILogger,
  ILoggerWithTraceIdAndCorrelationId,
  ILoggerWithTraceIdAndCorrelationIdAndOperationName,
} from '@bafx/logger';
import { Request } from 'express';
import { GraphQLResolveInfo } from 'graphql';
import { IContext } from './interfaces';

export const getRequestLogger = (logger: ILogger, request: Pick<Request, 'get'>): ILoggerWithTraceIdAndCorrelationId =>
  applyTraceIdAndCorrelationId(request.get('X-Trace-Id') || generateTraceId(), request.get('X-Correlation-Id') || generateTraceId(), logger);

export const withLogger =
  <Root, Args, Result>(
    operationName: string,
    resolver: (root: Root, args: Args, context: IContext, logger: ILoggerWithTraceIdAndCorrelationIdAndOperationName, info: GraphQLResolveInfo) => Result,
  ) =>
  (root: Root, args: Args, context: IContext, info: GraphQLResolveInfo): Result =>
    resolver(root, args, context, applyOperationName(operationName, context.loggerWithTraceId), info);
