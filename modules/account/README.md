# account
Requires Node.js 26.10.0 or later (the Docker image uses Node.js 26).

GraphQL is served at `/` using Apollo Server 5. JSON POST requests should send
`Content-Type: application/json`. GraphQL GET requests must include
`Apollo-Require-Preflight: true` or another supported CSRF prevention header.
The REST health check at `/health` does not require this header.
