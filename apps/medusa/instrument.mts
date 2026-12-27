import { subscribe } from 'node:diagnostics_channel';
import { Server } from 'node:http';

import { startReports } from '@minomarkt/observability/sentry';
import { init } from '@sentry/bun';

const LISTENS = 'tracing:net.server.listen:asyncStart';

const { KEEP_ALIVE_TIMEOUT, WORKER_MODE } = process.env;

if (KEEP_ALIVE_TIMEOUT !== undefined) {
    const milliseconds = Number(KEEP_ALIVE_TIMEOUT);
    subscribe(LISTENS, (message) => {
        if (
            typeof message === 'object' &&
            message !== null &&
            'server' in message &&
            message.server instanceof Server
        ) {
            message.server.keepAliveTimeout = milliseconds;
        }
    });
}

startReports({
    program: WORKER_MODE === 'worker' ? 'worker' : 'medusa',
    start: init,
});
