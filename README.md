# Account 
This is an Active Directory implementation in Node.js. Manage your users and groups via GraphQl easily.

# Intro
This repo contains 2 services: 
1. `account` - Service which provide GraphQl interface to Active Directory such as user login, user search, etc.
2. `ldap-mock` - Active Directory mock server used for development. Great pair with `account service`   


# Install, start

1. run `yarn` to install monorepo
2. Start and build in Docker: run `docker-compose up --build` in root repository
3. open web browser on url: `http://localhost:6010/`. You will be redirected to Apollo GraphQl Sandbox to write your first queries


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
