import { PluginDefinition } from 'apollo-server-core';
import { IContext } from './interfaces';
import { setRefreshTokenCookie } from './modules/token/cookies';

export const setRefreshToken: PluginDefinition = {
  requestDidStart: async () => ({
    willSendResponse: async (requestContext) => {
      const { config, response, refreshToken } = requestContext.context as IContext;
      if (refreshToken && config.refreshToken) {
        setRefreshTokenCookie(response, config.refreshToken, refreshToken);
      }
    },
  }),
};
