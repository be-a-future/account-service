import { ApolloServer } from '@apollo/server';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { expressMiddleware } from '@as-integrations/express4';
import { applyOperationName, applyTraceIdAndCorrelationId, generateTraceId, getLogger } from '@bafx/logger';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import cors, { CorsOptions } from 'cors';
import express from 'express';
import http from 'http';
import { setRefreshToken } from './apolloPlugins';
import { IConfig, IContext } from './interfaces';
import sdk from './ldap';
import { getRequestLogger } from './logger';
import { tokenUtils } from './modules/token';
import { refreshToken } from './modules/token/refreshToken';
import { isLdapReady } from './readiness';
import { schema } from './schema';
import { anonymize } from './utils';
import { validateApplicationConfig, validateNumericConfig } from './validation';

export interface IApplication {
  readonly httpServer: http.Server;
  readonly stop: () => Promise<void>;
}

const server = async (config: IConfig): Promise<IApplication> => {
  validateNumericConfig(config);
  validateApplicationConfig(config);
  const logger = getLogger(config.logger);
  const log = applyOperationName('index', applyTraceIdAndCorrelationId(generateTraceId(), generateTraceId(), logger));
  const app = express();
  const httpServer = http.createServer(app);
  const draining = new AbortController();

  const corsOptions: CorsOptions = {
    credentials: true,
    origin: config.allowedOriginsList,
  };

  app.use(bodyParser.json());
  app.use(cookieParser());

  if (config.allowedOriginsList) {
    app.use(cors(corsOptions));
  }

  if (config.refreshToken) {
    log.info('GET /refresh_token route enabled');
    app.get('/refresh_token', refreshToken(config, config.refreshToken, logger));
  }

  app.get('/health', (req, res) => {
    res.set('Cache-Control', 'no-store').json({ status: 'ok' });
  });
  app.get('/ready', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (draining.signal.aborted) {
      res.status(503).json({ status: 'unavailable' });
      return;
    }
    const requestLogger = getRequestLogger(logger, req);
    try {
      const ready = await isLdapReady(config, requestLogger, draining.signal);
      const available = ready && !draining.signal.aborted;
      res.status(available ? 200 : 503).json({ status: available ? 'ok' : 'unavailable' });
    } catch (error) {
      applyOperationName('readiness', requestLogger).error('LDAP readiness failed', error);
      res.set('Cache-Control', 'no-store').status(503).json({ status: 'unavailable' });
    }
  });

  const apollo = new ApolloServer<IContext>({
    schema,
    // The executable owns signals; factory users explicitly call stop().
    stopOnTerminationSignals: false,
    introspection: true,
    plugins: [ApolloServerPluginDrainHttpServer({ httpServer, stopGracePeriodMillis: 5000 }), setRefreshToken],
  });

  await apollo.start();
  try {
    app.use(
      '/',
      cors(config.allowedOriginsList ? corsOptions : undefined),
      expressMiddleware(apollo, {
        context: async ({ req, res }): Promise<IContext> => {
          const loggerWithTraceId = getRequestLogger(logger, req);
          applyOperationName('request', loggerWithTraceId).debug(`Request ${req.method}: ${req.path}`);
          const token = tokenUtils();

          return {
            config,
            ldapSdk: sdk(config),
            loggerWithTraceId,
            request: req,
            response: res,
            user: token.verifyToken(config.authToken.secret, req.header('Authorization')),
            token,
            anonymize: anonymize(config),
          };
        },
      }),
    );

    await new Promise<void>((resolve, reject) => {
      const listening = () => {
        httpServer.removeListener('error', failed);
        resolve();
      };
      const failed = (error: Error) => {
        httpServer.removeListener('listening', listening);
        reject(error);
      };
      httpServer.once('error', failed);
      httpServer.once('listening', listening);
      httpServer.listen({ port: config.port });
    });
  } catch (error) {
    try {
      await apollo.stop();
    } catch (cleanupError) {
      log.error('Failed to clean up after startup failure', cleanupError);
    }
    throw error;
  }
  const address = httpServer.address();
  log.info(`Server started on http://localhost:${address && typeof address !== 'string' ? address.port : config.port}`);

  // Every stop caller shares one drain, including concurrent callers.
  const stopped = new Promise<void>((resolve, reject) => {
    draining.signal.addEventListener(
      'abort',
      () => {
        void apollo.stop().then(resolve, reject);
      },
      { once: true },
    );
  });
  return {
    httpServer,
    stop: () => {
      draining.abort();
      return stopped;
    },
  };
};

export default server;
