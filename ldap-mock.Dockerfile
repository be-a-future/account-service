FROM node:16.5 AS builder

WORKDIR /app

COPY tsconfig.json package.json yarn.lock .yarnrc.yml Makefile ./

COPY .yarn ./.yarn

COPY ./modules/ldap-mock ./modules/ldap-mock
COPY ./modules/logger ./modules/logger

RUN yarn
RUN make ldap-mock

FROM node:16.5-alpine3.11

WORKDIR /app

COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn ./.yarn

COPY --from=builder /app/package.json /app/yarn.lock /app/.yarnrc.yml ./

COPY --from=builder /app/modules/logger/package.json ./modules/logger/
COPY --from=builder /app/modules/logger/build/ ./modules/logger/build/

COPY --from=builder /app/modules/ldap-mock/package.json ./modules/ldap-mock/
COPY --from=builder /app/modules/ldap-mock/lib/ ./modules/ldap-mock/lib/

RUN yarn workspaces focus ldap-mock --production
RUN yarn cache clean --all

CMD [ "node", "/app/modules/ldap-mock/lib/server.js" ]
