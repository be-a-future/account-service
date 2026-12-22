import { ApolloServer } from '@apollo/server';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { expressMiddleware } from '@as-integrations/express4';
import { pipe } from '@bafx/utils';
import { applyFunctionName, applyTraceId, getLogger } from '@falsy/logger';
import { createTerminus } from '@godaddy/terminus';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import cors, { CorsOptions } from 'cors';
import express from 'express';
import http from 'http';
import { setRefreshToken } from './apolloPlugins';
import { IConfig, IContext } from './interfaces';
import sdk from './ldap';
import { tokenUtils } from './modules/token';
import { refreshToken } from './modules/token/refreshToken';
import { schema } from './schema';
import { anonymize } from './utils';

const server = async (config: IConfig): Promise<http.Server> => {
  const logger = getLogger(config.logger);
  const log = pipe(logger, applyTraceId(undefined), applyFunctionName('index'));
  const app = express();
  const httpServer = http.createServer(app);

  const corsOptions: CorsOptions = {
    credentials: true,
    origin: config.allowedOriginsList,
  };

  app.use(bodyParser.json());
  app.use(cookieParser());

  if (config.allowedOriginsList) {
    app.use(cors(corsOptions));
  }

  app.use((req, _, next) => {
    log.debug(`Request ${req.method}: ${req.path}`);
    next();
  });

  if (config.refreshToken) {
    log.info('GET /refresh_token route enabled');
    app.get('/refresh_token', refreshToken(config, config.refreshToken, logger));
  }

  createTerminus(httpServer, {
    useExit0: true,
    signals: ['SIGTERM', 'SIGINT'],
    healthChecks: {
      '/health': async () => {
        log.debug('Health check call');
        return;
      },
    },
    onSignal: async () => {
      log.info('Server is starting cleanup');
      await server.stop();
    },
    onShutdown: async () => {
      log.info(`Cleanup finished, server is shutting down`);
      return;
    },
    logger: (msg, error) => {
      log.error(`terminus: ${msg}`, error);
    },
  });

  const server = new ApolloServer<IContext>({
    schema,
    // Terminus owns shutdown and stops Apollo after draining HTTP requests.
    stopOnTerminationSignals: false,
    plugins: [ApolloServerPluginDrainHttpServer({ httpServer }), setRefreshToken],
  });

  await server.start();
  app.use(
    '/',
    cors(config.allowedOriginsList ? corsOptions : undefined),
    expressMiddleware(server, {
      context: async ({ req, res }): Promise<IContext> => {
        const loggerWithTraceId = applyTraceId(req.get('X-Trace-Id'), logger);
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

  await new Promise<void>((resolve) => httpServer.listen({ port: config.port }, resolve));
  const address = httpServer.address();
  log.info(`Server started on http://localhost:${address && typeof address !== 'string' ? address.port : config.port}`);

  return httpServer;
};

export default server;
