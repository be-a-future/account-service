# Account

This is an Active Directory implementation in Node.js. Manage your users and groups via GraphQl easily.

# Intro

This repo contains two services:

1. `account` - Service which provide GraphQl interface to Active Directory such as user login, user search, etc.
2. `ldap-mock` - Active Directory mock server used for development. Great pair with `account service`

# Install, start

1. run `yarn` to install monorepo
2. Start and build in Docker: run `docker-compose up --build` in root repository
3. open web browser on url: `http://localhost:6010/`. You will be redirected to Apollo GraphQl Sandbox to write your first queries

# Docker image

How to pull docker image from Github and login to `ghcr.io`.

```shell
docker pull ghcr.io/be-a-future/account:<version>
```


# Docker-compose
Example of docker-compose.yml:
```
version: '3.1'

services:
  openldap:
    image: osixia/openldap
    domainname: "example.com"
    hostname: "example.com"
    environment:
      - LDAP_ORGANISATION=TEST
      - LDAP_DOMAIN=example.com
      - LDAP_ADMIN_PASSWORD=adminPassword
      - LDAP_BASE_DN=DC=example,DC=com
      - LDAP_REMOVE_CONFIG_AFTER_SETUP=false
    volumes:
      - ./volumes/ldap:/container/service/slapd/assets/config/bootstrap/ldif/custom
    ports:
      - "389:389"
      
  account:
    image: ghcr.io/be-a-future/account:2022-10-14-3251118045
    container_name: account
    ports:
      - "6010:6010"
    environment:
      - PORT=6010
      - LDAP_LOGIN_TIMEOUT=2000
      - LDAP_LOGIN_CONNECTION_TIMEOUT=10000
      - LDAP_SEARCH_TIMEOUT=10000
      - LDAP_SEARCH_CONNECTION_TIMEOUT=40000

      - HOSTNAME=docker-compose
      - ENVIRONMENT=development-docker

      - AUTH_TOKEN_SECRET=your_auth_token_secret
      - AUTH_TOKEN_EXPIRES_IN=10h
      - REFRESH_TOKEN_SECRET=your_refresh_token_secret
      - REFRESH_TOKEN_EXPIRES_IN=24h
      - REFRESH_TOKEN_COOKIE_NAME=refreshToken
      - REFRESH_TOKEN_COOKIE_SECURE=false

      - ALLOWED_ORIGIN_LIST=https://studio.apollographql.com,http://localhost:3000

      - ADMIN_USER=admin
      - ADMIN_PASSWORD=SuperStrongAdminPassword123!

      - LDAP_URL=ldap://openldap
      - LDAP_BIND_DN=cn=admin,dc=example,dc=com
      - LDAP_BIND_PASSWORD=adminPassword
      - LDAP_SUFFIX=DC=example,DC=com
      - LDAP_USERS_BASE_DN=CN=Users,DC=example,DC=com

      - LOGGER_LEVEL=info
      - LOGGER_SERVICE_NAME=account
    volumes:
      - ./volumes/logs:/var/log/echo
```


# Environment Variables

## Account Service

| Env name                       | Type                             | Description                                                                                                          | Example                                     |
|--------------------------------|----------------------------------|----------------------------------------------------------------------------------------------------------------------|---------------------------------------------|
| PORT                           | REQUIRED: NUMBER                 | Port to start the account service                                                                                    | 6000                                        |
| HOSTNAME                       | REQUIRED: STRING                 | Hostname of service (for logging)                                                                                    | my-app-server                               |
| LOGGER_SERVICE_NAME            | REQUIRED: STRING                 | Name of a service (for logging)                                                                                      | account                                     |
| LOGGER_LOG_LEVEL               | OPTIONAL: STRING                 | Lowest level of logging. Possible values: `debug`, `info`, `warning`, `error`. Default to `info` when not specified. | debug                                       |
| BUILD_NUMBER                   | OPTIONAL: STRING                 | Build number of your service (for logging)                                                                           |                                             |
| AUTH_TOKEN_SECRET              | REQUIRED: STRING                 | Secret for auth token to encrypt with                                                                                |                                             |
| AUTH_TOKEN_EXPIRES_IN          | REQUIRED: STRING                 | Expiration of auth token                                                                                             | 15m (15m - 15 minutes, 1h - 1 hour, ...)    |
| REFRESH_TOKEN_SECRET           | REQUIRED: STRING                 | Secret for refresh token to encrypt with                                                                             |                                             |
| REFRESH_TOKEN_EXPIRES_IN       | OPTIONAL: STRING                 | Expiration of refresh token                                                                                          |                                             |
| REFRESH_TOKEN_COOKIE_NAME      | OPTIONAL: STRING                 | This attribute sets name of a refresh token cookie header                                                            |                                             |
| REFRESH_TOKEN_COOKIE_SECURE    | REQUIRED WITH REFRESH TOKENS: BOOLEAN | Explicitly set true for HTTPS-only cookies or false for HTTP development. No default.                             | true                                        |
| REFRESH_TOKEN_COOKIE_SAME_SITE | OPTIONAL: STRING                 | Refresh cookie SameSite policy: lax (default), strict, or none. The none policy requires Secure=true.                 | lax                                         |
| ALLOWED_ORIGIN_LIST            | OPTIONAL: COMMA SEPARATED STRING | If specified, allows only specified origins in CORS. Required when used refresh token                                | http://localhost:3000, google.com           |
| LDAP_URL                       | REQUIRED: COMMA SEPARATED STRING | URL of your LDAP server (OpenLDAP, Active Directory,...) with port                                                   | ldap://my-ad-server:389                     |
| LDAP_BIND_DN                   | REQUIRED: STRING                 | DN (Distinguished Name) of LDAP admin user to perform initial LDAP bind operations                                   | CN=Administrator,CN=Users,DC=example,DC=com |
| LDAP_BIND_PASSWORD             | REQUIRED: STRING                 | Password of LDAP admin user                                                                                          |                                             |
| LDAP_SUFFIX                    | REQUIRED: STRING                 | DN Suffix of your domain                                                                                             | DC=example,DC=com                           |
| LDAP_SEARCH_TIMEOUT            | REQUIRED: NUMBER                 | Search request timeout in milliseconds                                                                               | 4000                                        |
| LDAP_SEARCH_CONNECTION_TIMEOUT | REQUIRED: NUMBER                 | Search connection to LDAP timeout in milliseconds                                                                    | 50000                                       |
| LDAP_SEARCH_PAGE_LIMIT         | OPTIONAL: NUMBER                 | If specified, search returns paginated result with a page limit. Useful for huge search result                       | 1000                                        |
| LDAP_LOGIN_TIMEOUT             | REQUIRED: NUMBER                 | Login request timeout in milliseconds                                                                                | 50000                                       |
| LDAP_LOGIN_CONNECTION_TIMEOUT  | REQUIRED: NUMBER                 | Login connection to LDAP timeout in milliseconds                                                                     | 50000                                       |
| ADMIN_USER                     | OPTIONAL: STRING                 | Username of super admin user. This user is not verified in LDAP                                                      | admin                                       |
| ADMIN_PASSWORD                 | OPTIONAL: STRING                 | Super admin password                                                                                                 | admin                                       |
| USERS_ALLOW_LIST               | OPTIONAL: COMMA SEPARATED STRING | If specified, only usernames in this list are allowed to login and verify                                            | admin,super-admin,joe                       |
| GROUPS_ALLOW_LIST              | OPTIONAL: COMMA SEPARATED STRING | If specified, user is also verified if is member of a group from this list                                           | auditors, secret-group                      |

Refresh-token cookies use `REFRESH_TOKEN_COOKIE_NAME` for both login and refresh,
and always include `HttpOnly` and `Path=/`. For a cross-site frontend, set
`REFRESH_TOKEN_COOKIE_SAME_SITE=none` and `REFRESH_TOKEN_COOKIE_SECURE=true`, serve
over HTTPS, and include the frontend origin in `ALLOWED_ORIGIN_LIST`. For an HTTP
development deployment running with `NODE_ENV=production`, explicitly set
`REFRESH_TOKEN_COOKIE_SECURE=false` and use `lax` or `strict`.

## Ldap-mock

| Env name            | Type             | Description                                                                                                          | Example                                     |
|---------------------|------------------|----------------------------------------------------------------------------------------------------------------------|---------------------------------------------|
| PORT                | REQUIRED: NUMBER | Port to start the account service                                                                                    | 6000                                        |
| HOSTNAME            | REQUIRED: STRING | Hostname of service (for logging)                                                                                    | my-app-server                               |
| LOGGER_SERVICE_NAME | REQUIRED: STRING | Name of a service (for logging)                                                                                      | account                                     |
| LOGGER_LOG_LEVEL    | OPTIONAL: STRING | Lowest level of logging. Possible values: `debug`, `info`, `warning`, `error`. Default to `info` when not specified. | debug                                       |
| BUILD_NUMBER        | OPTIONAL: STRING | Build number of your service (for logging)                                                                           | debug                                       |
| LDAP_BIND_DN        | REQUIRED: STRING | DN (Distinguished Name) of LDAP admin user to perform initial LDAP bind operations                                   | CN=Administrator,CN=Users,DC=example,DC=com |
| LDAP_BIND_PASSWORD  | REQUIRED: STRING | Password of LDAP admin user                                                                                          |                                             |
| LDAP_SUFFIX         | REQUIRED: STRING | DN Suffix of your domain                                                                                             | DC=example,DC=com                           |
| LDAP_USERS          | OPTIONAL: STRING | Users definition in JSON. See section of ldap-mock user definition                                                   |                                             |
| USERS_CONFIG_FILE   | OPTIONAL: STRING | Path to user definition. See section of ldap-mock user definition                                                    | /app/src/users.json                         |

## Ldap-mock user definition
Define `LDAP_USERS` environment variable as follows, or create a `json` file with following content and define path to it in `USERS_CONFIG_FILE` environment variable. 
```json
{
  "users": [
    {
      "username": "user",
      "password": "password",
      "givenName": "John",
      "sn": "Snow",
      "displayName": "SNOW John",
      "description": "CEO",
      "mail": "john.snow@example.com",
      "telephoneNumber": "111 222 333",
      "memberOf": [
        "CN=All,OU=Users,DC=example,DC=com"
      ],
      "userPrincipalName": "user@example.com"
    },
    {
      "username": "arya",
      "password": "password",
      "givenName": "Arya",
      "sn": "Stark",
      "displayName": "STARK Arya",
      "mail": "arya.stark@example.com",
      "telephoneNumber": "456789123",
      "memberOf": [],
      "userPrincipalName": "arya@example.com",
      "description": "USER"
    }
  ],
  "groups": [
    { "name": "CN=Admins,OU=Groups,DC=example,DC=com" },
    { "name": "CN=All,OU=Groups,DC=example,DC=com", "children": [ { "name": "CN=Marketing,OU=Groups,DC=example,DC=com"} ] }
  ]
}
```


# Login

This could be your first GraphQl login query:

```graphql
query Login($login: LoginInput!) {
    login(login: $login) {
        ... on LoginSuccess {
            username
            attributes {
                memberOf
                displayName
                mail
                department
            }
            accessToken {
                token
            }
        }
        ... on AccountError {
            key
            message
            messageLocal
        }
    }
}
```

and your variables could look like following:

```json
{
  "login": {
    "username": "user",
    "password": "password",
    "options": {
      "filter": "(&(objectcategory=user)(sAMAccountName={0}))",
      "scope": "sub"
    },
    "postProcess": {
      "memberOf": {
        "beautify": true
      }
    }
  }
}
```

If you perform such operation, you will receive similar response:

```json
{
  "data": {
    "login": {
      "username": "user",
      "attributes": {
        "memberOf": [
          "all"
        ],
        "displayName": "SNOW John",
        "mail": "john.snow@example.com",
        "department": null
      },
      "accessToken": {
        "token": "--YOUR-JWT-TOKEN-HERE--"
      }
    }
  }
}
```

# Me query

This query verifies user token and returns user object.
Example of Me GraphQl query:

```graphql
query Me {
    me {
        username
        isAdmin
        attributes {
            memberOf
        }
    }
}
```

Don't forget to add your Authorization header to tour request:
`Authorization: Bearer --YOUR-ACCESS-TOKEN--`

You can get access token after login query (see section above).

# User search

Search users in your Active Directory server.

Example GraphQl query could look like this:

```graphql
query Search($search: SearchInput!) {
    search(search: $search) {
        ... on SearchSuccess {
            result {
                displayName
            }
        }
        ... on AccountError {
            key
            message
            messageLocal
        }
    }
}
```

Don't forget to add your Authorization header to tour request:
`Authorization: Bearer --YOUR-ACCESS-TOKEN--`

You can get access token after login query (see section above).
