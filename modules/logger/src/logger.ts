import {TransformableInfo} from "logform";
import {defaultUUID} from "./utils";
import {IConfig, ILogger} from "./interfaces";
import {addColors, createLogger, format, transports} from "winston";
import {curry, Optional} from "fputils";

const commonFormat = (props: TransformableInfo): string => {
  const bits = [
    props.timestamp,
    props.hostname,
    props.buildVersion ?? '0',
    props.traceId || defaultUUID(),
    props.service,
    props.level,
    props.functionName,
    props.error ? `${props.message} [${props.error.message ?? ''}]` : props.message,
  ];

  return bits.join('|');
};

const customLevels = {
  levels: {
    error: 0,
    warn: 1,
    info: 3,
    debug: 4,
  },
  colors: {
    error: 'red',
    warn: 'yellow',
    info: 'green',
    debug: 'grey',
  },
};

/**
 * Vrátí logger modul
 *
 * @param {IConfig} config
 * @return {ILogger}
 */
export const getLogger = (config: IConfig): ILogger => {
  addColors(customLevels.colors);

  const logger = createLogger({
    levels: customLevels.levels,
    defaultMeta: {
      hostname: config.hostname,
      service: config.serviceName,
      functionName: '',
      buildVersion: config.buildVersion,
    },
    exitOnError: false,
    transports: new transports.Console({
      level: config.level || 'debug',
      format: format.combine(format.colorize(), format.timestamp(), format.json(), format.printf(commonFormat)),
      handleExceptions: true,
    }),
  });

  logger.on('error', (error) => {
    console.log(`Logger on error: `, error);
  });

  return {
    debug: curry((traceId: Optional<string>, functionName: string, message: string) => logger.log('debug', message, { traceId, functionName })),
    warn: curry((traceId: Optional<string>, functionName: string, message: string) => logger.log('warn', message, { traceId, functionName })),
    info: curry((traceId: Optional<string>, functionName: string, message: string) => logger.log('info', message, { traceId, functionName })),
    error: curry((traceId: Optional<string>, functionName: string, message: string, error: Error) => logger.log('error', message, { traceId, functionName, error })),
  };
};
