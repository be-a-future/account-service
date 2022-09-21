# Logger

Modul pro logování.


## Instalace
```shell
yarn add logger
```

## Použití
```typescript
import { getLogger, generateTraceId } from 'logger';

const logger = getLogger({
    hostname: 'localhost',
    directory: '/var/logs/',
    serviceName: 'test-service',
    level: 'info'
});

logger.info(generateTraceId(), 'Server is up', 'main')
```

## Log úrovně
- `debug`
- `info`
- `warn`
- `error`