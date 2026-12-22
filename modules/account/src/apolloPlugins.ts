import { ApolloServerPlugin } from '@apollo/server';
import { IContext } from './interfaces';
import { setRefreshTokenCookie } from './modules/token/cookies';

export const setRefreshToken: ApolloServerPlugin<IContext> = {
  requestDidStart: async () => ({
    willSendResponse: async (requestContext) => {
      const { config, response, refreshToken } = requestContext.contextValue;
      if (refreshToken && config.refreshToken) {
        setRefreshTokenCookie(response, config.refreshToken, refreshToken);
      }
    },
  }),
};
