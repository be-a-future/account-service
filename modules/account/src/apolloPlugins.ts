import { PluginDefinition } from 'apollo-server-core';

export const setRefreshToken: PluginDefinition = {
  requestDidStart: async () => ({
    willSendResponse: async (requestContext) => {
      if (requestContext.context.refreshToken) {
        requestContext.response.http?.headers.set(
          'set-cookie',
          `refreshToken=${requestContext.context.refreshToken.token};expires=${new Date(requestContext.context.refreshToken.expiresIn).toUTCString()}`,
        );
      }
    },
  }),
};
