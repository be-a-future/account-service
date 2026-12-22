FROM node:26-bookworm AS builder

WORKDIR /app

COPY tsconfig.json package.json yarn.lock .yarnrc.yml Makefile ./

COPY .yarn ./.yarn

COPY ./modules/ldap-mock ./modules/ldap-mock
COPY ./modules/account/package.json ./modules/account/package.json

RUN node .yarn/releases/yarn-3.2.3.cjs install --immutable
RUN node .yarn/releases/yarn-3.2.3.cjs workspace ldap-mock build

FROM node:26-alpine

ENV NODE_ENV=production

WORKDIR /app

COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn ./.yarn

COPY --from=builder /app/package.json /app/yarn.lock /app/.yarnrc.yml ./

COPY --from=builder /app/modules/ldap-mock/package.json ./modules/ldap-mock/
COPY --from=builder /app/modules/ldap-mock/lib/ ./modules/ldap-mock/lib/

RUN node .yarn/releases/yarn-3.2.3.cjs workspaces focus ldap-mock --production
RUN node .yarn/releases/yarn-3.2.3.cjs cache clean --all

CMD [ "node", "/app/modules/ldap-mock/lib/server.js" ]
