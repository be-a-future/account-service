FROM node:24-bookworm AS builder

WORKDIR /app

COPY tsconfig.json package.json yarn.lock .yarnrc.yml Makefile ./

COPY .yarn ./.yarn

COPY ./modules/ldap-mock ./modules/ldap-mock
COPY ./modules/account ./modules/account

RUN yarn install --immutable
RUN make account

FROM node:24-alpine

ENV NODE_ENV=production

ARG BUILD_NUMBER
ENV BUILD_NUMBER=$BUILD_NUMBER

ARG PORT
ENV PORT=$PORT

WORKDIR /app

COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn ./.yarn

COPY --from=builder /app/package.json /app/yarn.lock /app/.yarnrc.yml ./

COPY --from=builder /app/modules/account/package.json ./modules/account/
COPY --from=builder /app/modules/account/build/ ./modules/account/build/

RUN yarn workspaces focus account --production
RUN yarn cache clean --all

RUN apk add curl
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD curl -f http://localhost:$PORT/health || exit 1

CMD [ "node", "/app/modules/account/build/index.js" ]
